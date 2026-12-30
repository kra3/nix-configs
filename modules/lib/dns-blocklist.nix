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
    # LG TV content recognition (ACR) hosts the pinned LG lists lack.
    "||bwlkup.alphonso.tv^$important"
    "||cdn-aas-campaigns.alphonso.tv^$important"
    "||eu-acr21.alphonso.tv^$important"
    "||eu-acr111.alphonso.tv^$important"
    "||eu-bl-server.alphonso.tv^$important"
    "||eu-clockskew.alphonso.tv^$important"
    # PlayStation block and its exceptions.
    "||playstation.com^$important"
    "||playstation.com.*^$important"
    "||playstation.net^$important"
    "||playstation.net.*^$important"
    "||psndl.net^$important"
    "@@|feature.api.playstation.com^$important"
    "@@||stun.playstation.net^$important"
    "@@|stun.*.playstation.net^$important"
    "@@|ena.net.playstation.net^$important"
    "@@|post.net.playstation.net^$important"
  ];
}
