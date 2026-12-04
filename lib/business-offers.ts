// Only approved, paid campaigns belong in this public catalogue.
// Use ISO local dates, an inclusive start and exclusive end (Toronto).
export type Campaign = { id:string; garage:string; headline:string; startsOn:string; endsOn:string; magazineUrl?:string; banner?:string; videoUrl?:string };
export const campaigns: Campaign[] = [];
export function activeCampaigns(day:string) {
 return campaigns.filter(c=>c.startsOn<=day&&day<c.endsOn);
}
export const CALENDAR_MONTHLY_PRICE=50;
export const SEASONAL_PRICE=50;
