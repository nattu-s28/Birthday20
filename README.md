# Cinematic 3D Birthday Experience

React + React Three Fiber + drei + postprocessing + GSAP ScrollTrigger + Framer Motion + Tailwind.

    npm install
    npm run dev        # development
    npm run build      # production build in dist/

Personalise `src/config.js` (name, message, wish message), or share a link such as `/?name=Aisha`.

Scroll progress (0 to 1) is written to `src/lib/scrollState.js` by a pinned ScrollTrigger and read
inside the render loop by `CameraRig.jsx`, which damps it and moves the camera along one straight path.
Audio is synthesised with the Web Audio API and starts only after the music button is pressed.
All models are procedural (instanced where repeated), so there are no GLB downloads.
