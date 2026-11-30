# REVIVE 2026 – Worship Team Tracker (standalone)

One web app, one link.
- **Viewers** type a passcode and see the schedule, songs and lyrics (read-only).
- **Admins** sign in with email + password and can add, edit and delete time slots, and change event settings and the viewer passcode.

Everything is plain HTML/CSS/JS (no build step). Data lives in Supabase.

## Setup (about 10 minutes)

1. **Supabase project** – create a free project at supabase.com.
2. **Database** – open *SQL Editor*. Run `supabase.sql` (the whole file). Then open `seed.sql`, change `YOUR_ADMIN_EMAIL` and `CHANGE-THIS-PASSCODE`, and run it too.
   Then open `data.sql` and run it once. It loads the current schedule, welcomers, refreshments and team from the Claude artifact (song files are not included).
   Updating to a newer version of the app later? Just run `supabase.sql` again; it is safe to repeat. Do not run `seed.sql` again.
3. **Admin login** – *Authentication → Users → Add user*: use the same email you put in the SQL, set a password, tick "Auto Confirm User".
   Then *Authentication → Sign In / Providers → Email*: turn **off** "Allow new users to sign up" so nobody else can create accounts.
4. **Connect the app** – *Project Settings → API*: copy the Project URL and the `anon` public key into `config.js`.
5. **Host it** – put this folder in a GitHub repo and import it in Vercel (Framework: Other, no build command, output = root). Netlify or GitHub Pages also work.
6. Open the link. Viewers use the passcode; admins use the **Admin** tab.

## Good to know
- The anon key in `config.js` is public by design. Security comes from the database rules in `supabase.sql`: without the passcode nobody can read the schedule, and only listed admin emails can write.
- Use a passcode that is not easy to guess (a short phrase is better than a number). Change it any time from ⚙ settings; viewers will be asked for the new one.
- To add another admin: create the user in Supabase Authentication and add the email to the `admins` table.
- Pages: **Schedule**, **By stage**, **Welcomers** (welcomers added by the admin, each with the teams of their slots: pastor, lead, members and instruments) and **Refreshments** (who is in charge of snack boxes and sandwiches, snack boxes made, and boxes given per team). Each slot also has Projection and Sound people in charge, and the welcomers assigned to it.
- **Team** (admins edit it): add volunteers with their roles and available times. One person can have several roles at different times, and admins can leave comments for each person. Filter by role to see who is available for it.
- **My tasks** (everyone): when someone opens the link they pick their name and see their own to-do list: their available time, roles and times, any slot where they are named for Projection, Sound or as a welcomer, refreshment duties, and the admin's comments for them. Ticks are saved only on that person's device.
- Songs can have an attached file (PDF, PowerPoint, Word or image, up to 25 MB). Files are stored in the Supabase bucket `song-files` (created by `supabase.sql`). Only admins can upload; viewers open them from the song list.
- The schedule refreshes by itself every 30–45 seconds.
