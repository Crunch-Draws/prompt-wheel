PROMPT WHEEL
============

To open it: double-click index.html. It opens in your web browser. No internet setup is needed,
but the character pictures and fonts load from the web, so you need to be online for those.

Files
- index.html  the page
- styles.css  the look (colours, fonts, layout)
- app.js      how it works (spinning, challenges, saving draws)
- data.js     all the franchises, characters, poses, film stills, palettes, time limits and mediums

Adding a franchise or character: open data.js in a text editor (Notepad works), find the category,
and copy an existing { id, name, characters: [...] } block. Give it a new id.
Each character has a body: "human", "biped", "quad" or "sea". It decides which pose board they get
(Human pose ideas, Bipedal creature poses, Creature pose ideas or Fishy pose ideas). Change it if one is wrong.

Your past draws and toggles are saved inside the browser you use. Use "Back up" in Past draws to save
them to a file, and "Restore" to load them back (for example in another browser).
