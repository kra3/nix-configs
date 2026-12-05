{
  # Shared between sutala's and surasa's AdGuard so both block the same ad and tracker hosts.
  flake.lib.dns-blocklist.rules = [
    "||adservice.google.*^$important"
    "||adsterra.com^$important"
    "||amplitude.com^$important"
    "||analytics.edgekey.net^$important"
    "||analytics.twitter.com^$important"
    "||app.adjust.*^$important"
    "||app.*.adjust.com^$important"
    "||app.appsflyer.com^$important"
    "||doubleclick.net^$important"
    "||googleadservices.com^$important"
    "||guce.advertising.com^$important"
    "||metric.gstatic.com^$important"
    "||mmstat.com^$important"
    "||statcounter.com^$important"
  ];
}
