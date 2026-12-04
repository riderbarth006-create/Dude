# Broddster Birthday Trivia — Game Show Edition

A mobile-friendly live trivia website for the Broddster birthday livestream.

## Pages
- `/host` — private host control page (do not share with viewers).
- `/play` — player join page.
- `/health` — Render health check.

## Deploy to Render
1. Upload the contents of this folder to a new GitHub repository.
2. In Render, create a Blueprint from that repository, or create a Node Web Service.
3. Build command: `npm install`
4. Start command: `npm start`
5. The app serves the website from `public/`; keep that folder at the repository root.

## Audio
The website includes original synthesized game-show background music and sound effects. Browsers require a user gesture before audio can play, so tap **Music: Off** to turn on the music. Music and effects have separate toggles and volume sliders. No external audio files or copyrighted tracks are used.

## Image reactions
- Face image: waiting/loading state.
- Locked-in image: answer submitted, waiting for reveal.
- NOOO image: incorrect answer.
- Laying image: correct answer and final celebration.
- Broddster photo: small hidden Easter egg in the page background.

## Test before the event
Open `/host` on one device and `/play` on another. Create a two-question test game, join from the player page, answer, reveal, advance, and finish. Test on cellular data as well as Wi-Fi.

## Important limitations
- This site runs trivia only; it does not stream video or connect to YouTube chat/polls.
- It runs one room at a time.
- Game state and scores are held in server memory and are lost if the service restarts.
- The host page is not password-protected. Do not share its URL publicly.
- Free Render services may sleep while idle; open the site shortly before the event and keep the host page connected.
