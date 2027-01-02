# The Doer for the Mac

A small teacher that floats on your screen: a marble statue in white sunglasses. (The app file, and its name in the Mac's settings, is still **Dr. Von**, so your key, progress and permissions keep working.) He listens, talks, sees the screen he stands on, circles things in any app, and can click for you if you let him.

## Install (about 2 minutes)
Open **Terminal** (press ⌘ Space, type Terminal, press Enter), paste this and press Enter:

    git clone https://github.com/Kobby-Adjei/dr-von.git && cd dr-von && bash install.sh

It downloads Electron (the open-source frame apps like Slack use), checks it, puts Dr. Von inside, signs it on your Mac, and opens it. It clears the "downloaded from the internet" label from the finished app, because signing needs that. It never asks for your password. Needs macOS 13 or newer.

## First start
1. Paste your Google or OpenRouter key and press **Save and test**. Or choose **ChatGPT plan** to use the plan you already pay for: it needs OpenAI’s [Codex](https://developers.openai.com/codex/cli) program, signed in with ChatGPT. Voice chat then uses your plan’s limit, which your other Codex work shares, and never your OpenRouter credit or an API key. Pointing and drawing take a few seconds longer there. If the Mac asks about "Dr. Von Safe Storage", that is the Keychain locking your key. Choose Always Allow.
2. Press the microphone on Dr. Von and allow the **Microphone**. A card then asks to see your screen: press **Allow in Settings** and switch on **Dr. Von**. He notices, restarts and begins. **Share just this once** uses the Mac's own box instead: choose the whole screen, not one window.
   If he ever loses the picture, a red **Share screen** button appears beside him.
3. Press the yellow button and say hello.

"Click and type" is only needed for **Ask first** and **Drive**.

## Use
- **Click Von**, or the face on the bar: the menu. **Drag** him anywhere.
- **⌘⇧Space**: start or stop class from any app.
- **Show me**: he circles, you click. **Ask first**: he asks every time. **Drive**: he clicks simple things alone, and still asks before typing, running code, sharing, deleting or paying.
- Lost him? The small face in the menu bar at the top can bring him back.

## He watches, so you do not have to report
- He circles **Save**. You click it: the circle turns green, and he goes on by himself.
- Rest the pointer on the wrong button and he warns you. He cannot stop a fast click, but he notices it and tells you how to fix it.
- Circles follow their target when you scroll or move the window. Gone from view? An arrow shows where it is.
- He knows **that** you click or type, never **which** keys. He always sees the screen during class. **Eye on** in the menu pauses that until you press it again or start the next class.

## Ask him anything
He speaks Simplified Technical English (ASD-STE100): short sentences, one meaning for each word, one step at a time.

He answers what you ask, about the screen or anything else, and does not explain a page just because it opened. The course is there when you want it: say "teach me this" or "next part", or choose a part in the menu.

## How he teaches, when you ask for a lesson
- **Every part has three steps, shown as three dots:** read the code, change something, explain it. Only then the skill is yours.
- **He goes block by block.** The app holds the next block back until you said, clicked or typed something.
- **You guess before you run.** Then you turn one knob and compare.
- **He adapts.** Two misses: smaller steps and a new picture. Four times alone: less help and harder questions. What you explained comes back after a day, then later and later.
- **Speed:** Calm, Normal or Quick in the menu, or just say "slower".
- **Small buttons** appear when it is your turn: Got it, Simpler, Why?, Wait.
- **The knob lab:** say "give me the knob lab". He puts a test bench on your clipboard. Paste it in a new cell under “7. Train it”.

The numbers in his notes come from real runs of `app/lab-cell.py` with the notebook's own code: one run for each setting, 200 steps, on a normal processor. Yours can differ a little.

## His gestures
**He walks, but rarely.** Mostly he stays put and marks things from where he is. Now and then, at a big moment, or whenever you ask, he walks over, stands beside it and presents it with an open hand. Drag him at any moment and he stops. He never stands on what he shows.

**He acts.** Wave, cheer, nod, shrug, think, look up or down, crouch, cross his arms, hands on hips, facepalm, turn around, catch his breath, or sit on his throne while you work. He picks what fits what he says.

**He draws.** Circle, underline, yellow marker, box round a block, arrow, spotlight, numbers 1 2 3, an arrow from one thing to another, and big key caps. He chooses, or you ask: "put a spotlight on it", "number the steps", "show me what goes into what".
- Point at something and ask **"what is this?"** He checks where your pointer is.
- A spotlight ends after seven seconds, or as soon as you scroll.

## His board: ask him to draw it

Say “draw it” or “I can’t picture this”. He draws on a small board beside him, and talks while it appears: how parts connect, an analogy in small pictures, one neuron close up, numbers going through a layer, attention heads, tables, curves, or a free sketch. The app works out the sums in the neuron and layer pictures, so they are right.

- **Go inside**: click a part, or say “let’s go inside this”. He draws and explains only that part. **‹ Out** or “let’s go out” takes you back.
- **Play with a neuron**: in the close-up of one neuron, drag a number left or right. The bars and the bulb follow. He may ask you to make the bulb go dark.
- **Draw yourself**: press **Draw** on the board, or **Draw on the board** in the menu. He sees your circles, boxes and lines, and builds on them.
- **Draw on your notebook**: choose **Draw on the screen** in his menu, or say “let me draw on the page”. Circle a line of code and he talks about exactly that. **Use the page** keeps your lines while you click and type. Two fingers scroll the page any time. While class is on they scroll along with the page, and hide when their place is out of view. **Highlight** marks words in yellow, **Arrow** points from one thing to another, and **Copy picture** puts the page with your drawing on the clipboard, ready to paste in your notes. **Done** or Esc erases them.
- **Show me how**: ask “how do I find a dataset on Hugging Face?” or “how do I put this on GitHub?”. He opens the real page in your browser and points you through it, one step at a time. He opens well-known learning sites by himself and asks before any other. You sign in yourself.
- **Open in Excalidraw**: puts the drawing on your clipboard and opens excalidraw.com. Click the empty page and press ⌘V, then change it as you like.

## What leaves your Mac
While class is on: your voice, and a picture of the whole screen he stands on, about once a second. Notes such as "the student clicked Save" go along. They go to Google, through OpenRouter if you chose it. With your ChatGPT plan they go to OpenAI, and pictures go only when he looks or something happened. Finding the exact words to circle happens on your Mac. Stop ends everything. He also stops by himself after five quiet minutes.

## Change him and try it
The code is in `files/app`. Change a file, run `bash install.sh` again, and the new Von opens. Your key, progress and permissions stay. The installer makes one signing certificate on your Mac the first time (in `~/Library/Application Support/Dr. Von Signing`) and signs every update with it. Updating from a version before this asks for the permissions one last time.

- `teach.js`: how he teaches (his instructions and tools)
- `lesson.js`, `walk.js`: the course, and what he says about each block of code
- `tutor.js`: how he adapts to you
- `eye.js`, `watch.js`: how he sees and follows your screen
- `doer.js`, `doer.webp`: his body and every gesture
- `sketch.js`, `sketch-ideas.js`, `sketch-fix.js`, `sketch-read.js`, `board.js`, `pen.js`, `ink.js`: what he can draw, and the board it appears on
- `ui.html`, `ui.css`, `ui.js`: how he looks
- `course/train_a_tiny_gpt.ipynb`: the notebook he teaches from

## If something goes wrong
He says what failed instead of going quiet. `~/Library/Application Support/Dr. Von/class.log` lists what happened in class: kinds of messages and error codes only, never words, pictures or keys.

## Remove
Drag **Dr. Von** from the Applications folder in your home to the Trash. Your key and progress are in `~/Library/Application Support/Dr. Von`. The signing certificate is in `~/Library/Application Support/Dr. Von Signing`.

## Thanks
Much of the Mac part is based on [OpenSky](https://github.com/saadkamal/opensky) (MIT). All credits are in `files/app/CREDITS.txt`.
