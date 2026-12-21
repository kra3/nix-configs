"""Move finished Aurral albums into the beets-managed library."""

import functools
import glob
import json
import os
import re
import shutil
import subprocess
import time
import urllib.parse
import urllib.request
from collections import Counter

SRC = os.environ["AURRAL_LIBRARY"]
MUSIC = os.environ["MUSIC_ROOT"]
PLAYER_MUSIC_ROOT = "/data/library/music"
PROFILES = {
    "Indian": os.environ["BEETSDIR_INDIAN"],
    "Western": os.environ["BEETSDIR_WESTERN"],
    "Classical": os.environ["BEETSDIR_CLASSICAL"],
}
BEETS_BASE = os.environ["BEETS_BASE"]
KEEP_OVERLAY = os.environ["KEEP_OVERLAY"]
STATE = os.path.join(os.environ["STATE_DIRECTORY"], "notified.json")
PENDING = os.path.join(os.environ["STATE_DIRECTORY"], "pending.json")
SETTLE = int(os.environ.get("SETTLE_SECONDS", "900"))
# Aurral upgrades only files in its own folder, so lossy albums wait there for a lossless copy.
LOSSY_HOLD = float(os.environ.get("LOSSY_HOLD_DAYS", "14")) * 86400

AUDIO = (".flac", ".mp3", ".ogg", ".m4a", ".aac", ".opus", ".wav", ".wma", ".ape", ".wv")
LOSSLESS = (".flac", ".wav", ".ape", ".wv")
INDIAN = set(
    "hin hindi tam tamil mal malayalam tel telugu kan kannada urd urdu pan punjabi ben bengali"
    " mar marathi guj gujarati ori odia asm assamese bho bhojpuri raj rajasthani kok konkani tcy tulu".split()
)
NO_LANGUAGE = {"", "mul", "zxx", "und", "san", "sanskrit"}


def norm(name):
    """
    >>> norm("A.R. Rahman") == norm("AR Rahman")
    True
    >>> norm("÷") == norm("×")
    False
    """
    return re.sub(r"[\W_]+", "", name.casefold()) or name.casefold()


def route(languages, genres, artist, folders):
    """Pick the library for an album; folders maps a library to its normalised artist folders.

    >>> f = {"Indian": {"arrahman", "deepakdev"}, "Western": {"dido", "deepakdev"}, "Classical": {"mozart"},
    ...      "Indian classical": {"msubbulakshmi"}}
    >>> route({"hin"}, set(), "New Singer", f)
    'Indian'
    >>> route({"eng", "tamil"}, set(), "Dido", f)
    'Indian'
    >>> route({"eng"}, set(), "A.R. Rahman", f)
    'Indian'
    >>> route(set(), set(), "Dido", f)
    'Western'
    >>> route({"eng"}, set(), "New Band", f)
    'Western'
    >>> route({"eng"}, set(), "Deepak Dev", f)
    'Western'
    >>> route(set(), set(), "Deepak Dev", f) is None
    True
    >>> route({"zxx"}, set(), "New Band", f) is None
    True
    >>> route({"hin"}, {"Hindustani Classical"}, "New Singer", f)
    'Indian classical'
    >>> route({"tam"}, {"Classical"}, "New Singer", f)
    'Indian classical'
    >>> route(set(), set(), "M. Subbulakshmi", f)
    'Indian classical'
    >>> route(set(), set(), "Mozart", f)
    'Classical'
    >>> route({"eng"}, {"Classical", "Opera"}, "New Orchestra", f)
    'Classical'
    """
    languages = {v.strip().casefold() for v in languages}
    name = norm(artist)
    if name in folders["Indian classical"] or any(re.search("carnatic|hindustani", g, re.I) for g in genres):
        return "Indian classical"
    if name in folders["Classical"] or any(re.search("classical", g, re.I) for g in genres):
        return "Indian classical" if languages & INDIAN else "Classical"
    if languages & INDIAN:
        return "Indian"
    homes = [lib for lib in ("Indian", "Western") if name in folders[lib]]
    if len(homes) == 1:
        return homes[0]
    return "Western" if languages - NO_LANGUAGE else None


def beet(library, *args, overlay=None):
    cmd = ["beet", "--config", BEETS_BASE, *(["--config", overlay] if overlay else []), *args]
    return subprocess.run(
        cmd, env=dict(os.environ, BEETSDIR=PROFILES[library]), stdin=subprocess.DEVNULL, capture_output=True, text=True
    )


@functools.cache
def beet_rows(library, fields, *query):
    out = beet(library, "ls", "-f", "\t".join("$" + f for f in fields), *query)
    if out.returncode != 0:
        raise RuntimeError("beet ls failed: " + out.stderr[-500:])
    return [line.split("\t") for line in out.stdout.splitlines() if line.count("\t") == len(fields) - 1]


def artist_folders():
    def names(*parts):
        path = os.path.join(MUSIC, *parts)
        return {norm(d) for d in os.listdir(path)} if os.path.isdir(path) else set()

    return {
        "Indian": names("Indian"),
        "Western": names("Western"),
        "Classical": names("Classical", "Western"),
        "Indian classical": names("Classical", "Carnatic") | names("Classical", "Hindustani"),
    }


def albums():
    # _flows and _playlists are Aurral's own and rotate.
    return sorted(f.rstrip("/") for f in glob.glob(SRC + "/[!_]*/*/"))


def settled(folder):
    stats = [os.stat(os.path.join(folder, n)) for n in os.listdir(folder)]
    newest = max((max(s.st_mtime, s.st_ctime) for s in stats), default=time.time())
    lossy = any(n.lower().endswith(AUDIO) and not n.lower().endswith(LOSSLESS) for n in os.listdir(folder))
    return time.time() - newest > (max(SETTLE, LOSSY_HOLD) if lossy else SETTLE)


def process(folder):
    """Import one album; returns why it was left in place, or None."""
    from beetsplug.normalize_names import DUO_ACTS, normalize_segment
    from mediafile import MediaFile

    files = {n: MediaFile(os.path.join(folder, n)) for n in os.listdir(folder) if n.lower().endswith(AUDIO)}
    tags = list(files.values())
    ids = {n: t.mb_trackid for n, t in files.items()}
    releases = {t.mb_albumid for t in tags}
    groups = {t.mb_releasegroupid for t in tags}
    # Aurral recognises a moved file by these IDs; without them it would download the album again.
    if not all(ids.values()) or None in releases | groups or len(releases) > 1 or len(groups) > 1:
        return "missing or mixed MusicBrainz IDs"
    if len(set(ids.values())) != len(ids):
        return "the same recording appears twice"

    artist = tags[0].albumartist or tags[0].artist or ""
    languages = {v for t in tags for v in t.languages or []}
    library = route(languages, {g for t in tags for g in t.genres or []}, artist, artist_folders())
    if library is None:
        return "can't tell whether it is Indian or Western"
    if library == "Indian classical":
        return "Carnatic or Hindustani has no beets profile, needs a manual import"

    overlay = None
    spellings = Counter()
    for lib in PROFILES:
        rows = beet_rows(lib, ("mb_releasegroupid", "mb_albumid", "mb_trackid", "albumartist", "album", "path"))
        if any(r[5].startswith(folder + "/") for r in rows):
            # An interrupted import left rows for files it never moved; this drops the rows, not the files.
            beet(lib, "remove", "-f", "path:" + folder)
        if lib == library:
            spellings.update(r[3] for r in rows if norm(r[3]) == norm(artist))
        name = (norm(artist), norm(tags[0].album or ""))
        rows = [
            r
            for r in rows
            if not r[5].startswith(folder + "/") and (r[0] in groups or (norm(r[3]), norm(r[4])) == name)
        ]
        if not rows:
            continue
        late_tracks = lib == library and {r[1] for r in rows} == releases and not {r[2] for r in rows} & set(ids.values())
        if not late_tracks:
            return "already in the " + lib + " library"
        overlay = KEEP_OVERLAY

    # beets picks the folder before its own name clean-up runs. Keep an artist's existing spelling ("AC/DC").
    spelling = spellings.most_common(1)[0][0] if spellings else normalize_segment(DUO_ACTS.get(artist, artist))
    for tag in tags:
        if tag.albumartist != spelling:
            tag.albumartist = spelling
            tag.save()

    with open(PENDING, "w") as f:
        json.dump([folder, library, list(releases), ids], f)
    result = beet(library, "import", "-q", "-A", folder, overlay=overlay)
    moved = finish(folder, library, releases, ids)
    if moved < len(ids):
        print(result.stdout[-1000:], result.stderr[-1000:])
        return "beets imported only " + str(moved) + " of " + str(len(ids)) + " tracks"
    return None


def finish(folder, library, releases, ids):
    """Bring lyrics and playlists along for the tracks beets moved; returns how many it moved."""
    beet_rows.cache_clear()
    moved = {}
    for n, rec in ids.items():
        paths = [r[1] for r in beet_rows(library, ("mb_albumid", "path"), "mb_trackid:" + rec) if r[0] in releases]
        if os.path.exists(os.path.join(folder, n)) or not paths or not os.path.exists(paths[0]):
            continue
        moved[n] = paths[0]
        lyrics = os.path.join(folder, os.path.splitext(n)[0] + ".lrc")
        new_lyrics = os.path.splitext(paths[0])[0] + ".lrc"
        if os.path.exists(lyrics) and not os.path.exists(new_lyrics):
            shutil.move(lyrics, new_lyrics)
    repoint_playlists({
        "../" + os.path.relpath(os.path.join(folder, n), SRC): os.path.join(PLAYER_MUSIC_ROOT, os.path.relpath(p, MUSIC))
        for n, p in moved.items()
    })
    os.remove(PENDING)
    for d in (folder, os.path.dirname(folder)):
        try:
            os.rmdir(d)
        except OSError:
            break
    if moved:
        print("IMPORTED", len(moved), "tracks", folder, "->", os.path.dirname(next(iter(moved.values()))))
    return len(moved)


def repoint_playlists(moved):
    """Aurral only rewrites its playlist files later, so point moved tracks at their new place."""
    folder = os.path.join(SRC, "_playlists")
    for name in os.listdir(folder) if os.path.isdir(folder) else []:
        if not name.endswith(".m3u"):
            continue
        path = os.path.join(folder, name)
        with open(path, encoding="utf-8", newline="") as f:
            old = f.read()
        new = "\n".join(moved.get(line, line) for line in old.split("\n"))
        if new != old:
            with open(path, "w", encoding="utf-8", newline="") as f:
                f.write(new)


def notify(text):
    def cred(name):
        with open(os.path.join(os.environ["CREDENTIALS_DIRECTORY"], name)) as f:
            return f.read().strip()

    try:
        data = urllib.parse.urlencode({"chat_id": cred("telegram-chat-id"), "text": text}).encode()
        url = "https://api.telegram.org/bot" + cred("telegram-bot-token") + "/sendMessage"
        urllib.request.urlopen(urllib.request.Request(url, data=data), timeout=15)
        return True
    except Exception as e:
        # The exception text can contain the token.
        print("telegram notify failed:", type(e).__name__)
        return False


def main():
    try:
        with open(STATE) as f:
            notified = json.load(f)
    except FileNotFoundError:
        notified = {}

    def save():
        with open(STATE + ".tmp", "w") as f:
            json.dump(notified, f)
        os.replace(STATE + ".tmp", STATE)

    if os.path.exists(PENDING):
        with open(PENDING) as f:
            finish(*json.load(f))

    for folder in albums():
        try:
            if not any(n.lower().endswith(AUDIO) for n in os.listdir(folder)) or not settled(folder):
                continue
        except FileNotFoundError:
            continue
        try:
            reason = process(folder)
        except Exception as e:
            reason = "error: " + type(e).__name__
            print(folder, repr(e))
        if reason is None or notified.get(folder) == reason:
            continue
        print("LEFT", folder, "|", reason)
        if notify("Aurral album not moved, " + reason + ": " + os.path.relpath(folder, SRC)):
            notified[folder] = reason
            save()

    notified = {f: r for f, r in notified.items() if os.path.isdir(f)}
    save()


if __name__ == "__main__":
    main()
