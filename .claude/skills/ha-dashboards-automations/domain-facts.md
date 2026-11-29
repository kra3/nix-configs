# Devices and integrations

- **Frigate**: per-zone entities appear only after the integration reloads; zone person sensors work only while `detect` is on. `detect` stays on only in `armed_away`, otherwise it wakes on camera motion and sleeps after a quiet period, so a person who sits down while it is off stays invisible. Tuning: `modules/services/surveillance/nvr.nix`.
- **Alarmo** restores via `RestoreEntity`, falling back to disarmed only with no saved state. `input_select.alarm_restore_mode` records only on an arm change. Raw camera `*_motion` sensors are disabled in live state; `_all_occupancy` / `_person_occupancy` cover them.
- **ZG-102ZM** sensors are vibration-only: their `*_contact` entities never report (the "not reporting" chip).
- **Knock** notifications follow the `front_door_knock` event (double knock), never the raw `binary_sensor.front_door_knock_vibration`.
- **Climate**: thresholds are `input_number.climate_*`, macros in `custom_templates/climate.jinja`. Hue PIR rooms report no humidity.
- **Default dashboard** persists only via Profile → General → Default Dashboard; the Dashboards-list "set default" is browser-local.
- **Containers**: a quadlet reading a sops template at a stable path needs a content-hash env var, or content-only edits never restart it.
- **Camera speakers** (`camera-announce`): only the Imou Ranger Uno plays audio, over DHHTTP `visualtalk` port 8086 (send-only AAC 16 kHz, talk track 64, `encrypt=3`); the Duo plays nothing; RTSP backchannel and the port-80 API don't work. Sounds are generated in memory and served as WAV to Music Assistant (HA's TTS URL was silent on MA players).
- **Music Assistant announcements**: always pass `announce_volume` (without it the Denon jumped to 74 %). The Denon is `media_player.home_theater_2`: announce volume ≈ display × 0.4 + 24 (65 reads 50), drifts a few points per announcement and switches to `NET`; `MCH STEREO` is the multi-channel mode, remembered per input. MA calls block until the clip ends; the first start is sometimes silent, so loops re-play.
- **Music Assistant API via HA**: `rest_command.ma_api`; `player_queues/items` has no index field (use array position), `player_queues/get` gives `current_index`.
- **LG TV**: powers on to its last input; the dashboard power button opens the `default: true` app. AIOStreams/Jellyfin remote play needs the app in the foreground and its session matched by client plus device name substring (the AIOStreams app reports `LG OLED77C35LA`).
