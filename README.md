# Papağan mic test

Compare microphones for the Speech Repair Assistant (CS 449/549, Group 32).
One speaker reads the practice sentences once with each microphone; speech recognition (Whisper base,
Transformers.js) runs in the browser. The log and the recordings stay in the browser until you press
**Download results (.zip)**.

**Use it:** open the GitHub Pages link in Chrome or Edge, plug in one microphone, choose it under
“Which microphone is connected?” and under “Microphone”, check the room, start. Repeat for each
microphone with the same code (MIC). After the last run, download the results.

**Analyse:** unzip the results inside the `speech-repair-assistant` project folder and run
`python3 study/mic_analysis.py`. Figures go to `study/mic_results/figures`.

Test without the speech model: add `?mock=1` to the address.
