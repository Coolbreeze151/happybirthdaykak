# For Kakak Sha’irah

A private birthday card for Kakak from the family. Built with Next.js 16, Motion, Tailwind CSS 4 and canvas-confetti, and designed for phones (iPhone and Android).

The theme follows a school day into New Year’s Eve: a chalkboard, then the teacher’s desk, then the night sky. Her big, round black cat is in every scene.

## How it works

1. **Gate.** "Soalan 1 (1 markah)": she answers "When did your story begin?" on scroll wheels in a wooden-framed slate. The day and month wheels wrap around, so scrolling up from 01 Jan reaches 31 Dec at once, and the screen fits on short phones without scrolling. Wrong answers get a red-pen comment; the right one gets *Betul!*, a red tick and a gold star. The server checks the date and only then sends the letters, so they never appear in the page source or the JavaScript.
2. **Intro.** "Happy Birthday, Kakak Sha’irah" is chalked onto the board, her age counts up (tap it for confetti), and the cat walks in and sits on a note pinned to the board. Tap the cat to pet it: it purrs (sound, plus vibration on Android).
3. **Letters.** Each family member's letter is an exercise book on her desk, with its own cover colour, illustration and *Nama / Subjek* label. A book opens into a full-screen letter on ruled paper, and every time one opens the cat drops by with its own little scene for that letter: a stroll, peek-a-boo over the bottom edge, chasing a ball of yarn, hanging upside down from the top, a quick nap, pouncing after a butterfly, and, for Faris's letter, sitting with hearts floating up. There's also *zoomies*. Re-opening a letter brings a different scene, so re-reading never repeats. The cat is aware of her: its eyes follow wherever she touches, it gives her slow blinks (a cat's "I love you"), it chirps hello, leaves fading paw prints on the paper, plops down with a puff of dust, and shows little speech bubbles (!, ?, ♪, ♥, mrrp?). Tap or stroke it to purr; while it's sitting, peeking or napping, petting makes it stay longer, and on a slow walk a tap makes it stop and sit with her. She can also **drag it upwards to pick it up**: it dangles, long and surprised, swinging as she moves it; let go and it drops, lands on its feet with a thud, shakes itself off, says "hmph!", forgives her with a slow blink and stalks off. Its pupils go big and round when it's excited. If she reads quietly for a while, it sneaks back to curl up asleep in the corner, and startles awake when she scrolls. At the end of every letter, a big black paw reaches up from the bottom of the screen and co-signs it with an inky paw print. It signs the report card too. Reaching the end stamps it *Read with love*, and a gold star goes on her sticker chart.
4. **Finale.** Faris's letter is an envelope with the cat asleep on top. Tap it and the cat grumbles, "Mrrp. Not yet." Once she has read the others, the cat moves aside and the envelope glows.
5. **Cake.** She makes a wish, then drags a ribboned cake knife down through the cake. The cut follows her finger, crumbs fall, and the phone ticks as the blade goes through (on Android). A slice slides onto a plate showing the sponge, cream and jam inside, then fireworks go up over the city for New Year's Eve, including heart-shaped ones. She can tap the sky to launch more. A "Cut it for me" button and the keyboard do the same, so nobody depends on the gesture.
6. **Report card.** A school report card from "Our Family School", with A+ in every subject, a remark, and everyone's signatures. The labels are in English and the descriptions mix English and Malay. It's stamped *Passed with distinction*.

The Android back gesture and the iPhone edge swipe close a letter or step back a screen. The address bar takes on the colour of each scene, and the screen stays awake while she reads. On later visits her phone remembers the answer and re-checks it with the server, so she goes straight back in.

## Editing the content

Everything is in `src/content/letters.ts`:

- **Messages:** replace each `body`. Put a blank line between paragraphs. Single line breaks are kept, which suits poems.
- **Book labels:** change each `subject` (the fun line on the cover).
- **Sign-offs:** each letter ends "Love, *name*" (Faris's ends "With all my love,"). Set `signoff` to change it, or to `""` to end with just the name (as Haziqah's and Ismah's do).
- **Her cat's name:** set `CAT_NAME`. When it's `null`, the card says "the cat".
- **Report card:** edit the `report` subjects, grades and remark.
- **Adding someone** (for example, Inara): copy one of the entries and give it a new `id`. The emblem choices are `oak`, `bloom`, `house`, `balloon`, `stethoscope`, `rocket` and `compass`.

**Keep this GitHub repository private**: the letters are stored in it.

## Music

The music is generated live in the browser (`src/lib/score.ts`), the same score as Shafi'e's card: no audio files and nothing to license. It plays a music-box "Happy Birthday" (public domain) when the card opens, a calm bed while she reads, a chime as each letter opens, hushed chords for the last letter and the wish, and a bright reprise when the candles go out. This card adds a purr for the cat, a knife slicing through the cake, firework booms and a rubber-stamp thunk. On iPhone it plays even with the silent switch on (iOS 17+).

## Run locally

```bash
npm install
npm run dev
```

## Deploy on Vercel

Import the repository in Vercel and deploy. No environment variables are needed. Open the link on a phone to test before sharing it.

Optional: set `BIRTHDAY` (YYYY-MM-DD) to change the answer to the question. It defaults to 1994-12-31.
