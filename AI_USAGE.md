# Which AI tools did you use?
I only used [__Claude__](https://claude.com/) for my project. I utilized the **Sonnet 5.5** Model with **medium** effort.

# How they helped (planning, coding, debugging, etc.)
Claude helped with coding and debugging. I had already planned out a very thorough list of all features and a very specific order to implement them in (to prevent overwriting and re-working exisitng architecture of the project). This ordering helped make the process very seamless and smooth as the AI agent never had to rewrite/rework any foundational files. Majority of the time, Claude provided code that was errorless and satisfied all features that I requested. Nonetheless, all code was double-checked/tested by me and at times I did have to refactor the code to delete any unnecessary or overengineered sections. It was also important to feed my codebase back to Claude to ensure it doesn't overwrite my changes.

# Any limitations or issues you ran into
Sometimes Claude provided code that was a little inconsistent from other areas. For example, both the Dashboard and Analytics panel showcase graphs with timeline ranges but had differing definitions of "Yearly":
- Does yearly mean seeing per year such as 2024 - 2026?
- Or does yearly mean seeing the entire scope of a year (Jan - Dec)?
However, this was a very simple fix as I just had to choose and clarify what to fix.

One other limitation I ran into was running into the free limit rate. Depending on the prompt, the quota could max out quickly and would pause until the next reset. This would slow things down but didn't affect the quality of the code.
