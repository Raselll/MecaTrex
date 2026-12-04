# BandWhip business promotions (v1)

## Configuration
Set NEXT_PUBLIC_BANDWHIP_PROMOTIONS_EMAIL in .env.local and deployment environment to the approved BandWhip business contact. Restart/rebuild after changing it. The request form prepares an email draft, then opens the user's email app; it does not send a message automatically or claim delivery.

## Publish an approved campaign
After agreeing on content, payment and dates, upload approved magazine PDF and optional MP4 (public HTTPS URLs or files under public/). Add a record in lib/business-offers.ts and deploy. Example (illustrative only, do not publish as a real ad):

    {
      id: "garage-winter-2027",
      garage: "Sample garage",
      headline: "Winter car care",
      startsOn: "2027-01-01",
      endsOn: "2027-04-01",
      magazineUrl: "/campaigns/sample-winter.pdf",
      banner: "Winter tire service — contact the garage for details"
    }

Dates are Toronto local dates; start inclusive, end exclusive. Only active campaigns appear in the homepage ticker and magazine/video section. For a video-only campaign omit magazineUrl and banner and supply videoUrl. Use only authorized content and explicit sponsor labels. No paid media budget is included by default. Do not expose private contact details in the campaign list.

## Smoke tests
- /promotions: switch seasons; select each package; verify the email draft reflects the package and frequency.
- /: existing marquee remains; no fictitious sponsor appears with empty catalogue. Test an approved record locally and verify expiration.
- /detailed-calendar and owner calendar: $50/month.
- Test desktop and mobile navigation, keyboard focus and visual acknowledgement of clicks. Press feedback is NOT a success confirmation; asynchronous operations need their own pending/success/error states.
- Existing reservations, standard calendar and employee permissions are intentionally untouched.

This version uses a manually managed catalogue and email inquiries, not automatic billing, an admin publishing interface or automated social posting.
