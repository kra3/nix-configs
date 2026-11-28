const fmt = (tz, o) => new Intl.DateTimeFormat("en-GB", { timeZone: tz, hourCycle: "h23", ...o });

export const clock = (d, tz) => (isNaN(d) ? "" : fmt(tz, { hour: "2-digit", minute: "2-digit" }).format(d));
export const hourIn = (d, tz) => Number(fmt(tz, { hour: "2-digit" }).format(d));
export const dayIn = (d, tz, o) => fmt(tz, o).format(d);
