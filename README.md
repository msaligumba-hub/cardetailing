# Karman Detailing — slot booking app

Book car wash, dry cleaning, ceramic coating, PPF and paint jobs. GST is worked out at 18%. The app works offline and syncs to Google Sheets and Google Calendar.

**Live app:** https://msaligumba-hub.github.io/cardetailing/

## Pages
| Link | Who it's for |
|---|---|
| `https://msaligumba-hub.github.io/cardetailing/` | **Customers** — send this link to book a slot |
| `https://msaligumba-hub.github.io/cardetailing/admin.html` | **Studio staff** — locked with the access code |

## Files
| File | What it is |
|---|---|
| `index.html` | Customer booking page (photo service cards, slots, WhatsApp confirmation) |
| `admin.html` | Studio board: day schedule, statuses, walk-ins, prices & hours, Google sync, backups |
| `core.js`, `style.css` | Shared logic (slots, GST, offline queue, Google sync) and design |
| `img/` | Service photos, logo |
| `manifest.json`, `sw.js`, icons | Installable + works offline |
| `google-apps-script/Code.gs` | Paste into the bookings Google Sheet (Extensions → Apps Script) |

> Do **not** commit the real `STAFF_KEY` here — this repo is public. Change it only inside Apps Script.

## Connect Google Sheets + Calendar

```
1. CREATE THE SHEET
   Go to sheets.new and name it "Karman Detailing Bookings".

2. ADD THE SCRIPT
   In the Sheet: Extensions > Apps Script. Delete what's there and paste all of Code.gs.
   At the top, change:
     SUBMIT_TOKEN  - any word, e.g. 'karman-book-2027'
     STAFF_KEY     - a private password for studio devices only
   Click Save.

3. RUN SETUP ONCE
   Choose "setup" in the function dropdown > Run > allow the permissions
   (Google will warn "unverified app" - click Advanced > Go to project).
   This creates the "Bookings" tab and a calendar named "Karman Detailing Bookings".

4. DEPLOY
   Deploy > New deployment > type: Web app
     Execute as: Me
     Who has access: Anyone
   Deploy, then copy the Web app URL (ends in /exec).

5. PUT THE URL IN THE APP
   Open core.js in a text editor, find near the top:
     const CONFIG={url:'',token:'karman-book'};
   Paste the URL between the first quotes and set token to your SUBMIT_TOKEN, e.g.
     const CONFIG={url:'https://script.google.com/macros/s/AKfy.../exec',token:'karman-book-2027'};
   Save.

6. PUT THE APP ONLINE (needs https)
   Upload ALL files in this folder (index.html, manifest.json, sw.js, icon-192.png,
   icon-512.png) to any https host: Netlify Drop (app.netlify.com/drop - drag the folder),
   GitHub Pages, or your own domain. Open the link on a phone > "Add to Home Screen".

7. STUDIO DEVICES
   In the app: Studio tab > PIN > "Google Sheets & Calendar sync" > enter the STAFF_KEY
   > Save & sync now. That device now sees every booking from every phone.

8. SEE THE SCHEDULE
   The bookings appear in Google Calendar under "Karman Detailing Bookings".
   To show it on staff phones: Google Calendar (web) > Settings > that calendar >
   "Share with specific people" > add their Gmail.
   Colours: blue = Confirmed, yellow = In progress, green = Completed, grey = Cancelled.

HOW SYNC WORKS
- Every booking is saved on the device first, so the app works with no internet.
- The top-right button shows "2 waiting" while offline; uploads happen automatically
  when the internet returns (also every minute, and when you tap the button).
- If two devices book the last bay of the same slot while offline, both are kept and
  marked "Slot clash" in the app, the Sheet and the Calendar, so staff can call one customer.
- You can change the Status column in the Sheet by hand; the calendar updates the next
  time a studio device syncs.

CHANGING THE SCRIPT LATER
Deploy > Manage deployments > pencil icon > Version: New version > Deploy.
(This keeps the same URL. "New deployment" would give a new URL.)
```
