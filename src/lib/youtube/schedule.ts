/**
 * One cron trigger fires every 5 minutes, because Cloudflare's free plan allows only
 * 5 triggers for the whole account. On Fridays (UTC) every run syncs, for the live
 * Jumuah khutbah; on other days only the runs at :00 and :30 do.
 */
export function shouldSync(at: Date): boolean {
  return at.getUTCDay() === 5 || at.getUTCMinutes() % 30 < 5;
}
