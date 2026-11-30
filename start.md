# NOISE SWITCH — Interactive Web Art Installation

## 1. Project concept

Create an immersive, photorealistic, browser-based interactive digital art installation called **NOISE SWITCH**.

The project explores digital overstimulation, information overload and the desire to disconnect from modern digital noise.

The experience takes place inside a moving vintage subway train. The user sees a close-up of a cream-colored metal subway wall with a mechanical red rotary switch and a bilingual industrial sign:

РУЧКА ВЫКЛЮЧЕНИЯ ШУМА

THE NOISE SWITCH LEVER

The user must physically interact with the virtual switch using their hand in front of a webcam. Once the switch is turned, the digital world shuts down, leaving a silent vintage CRT terminal with a philosophical message.

The experience should feel like an interactive artwork, not a conventional website or a video game.

## 2. Technology stack

Use:

- Vite
- TypeScript with strict mode
- Vanilla Three.js
- WebGPURenderer
- Three.js Shading Language (TSL)
- GLTFLoader
- MediaPipe Hand Landmarker (@mediapipe/tasks-vision)
- GSAP for animation timelines
- Web Audio API
- Vanilla CSS
- Vitest for testing core interaction logic

Do not use React, React Three Fiber, Tailwind, backend services or physics engines.

Use current stable versions of dependencies and compatible official APIs. Avoid deprecated Three.js APIs.

## 3. Assets and existing 3D model

A ready-made 3D model generated with Meshy AI will be provided inside public/models/.

Before implementing the scene:

- Inspect the available GLB/GLTF files.
- Analyze the model hierarchy, meshes, materials, dimensions and transforms.
- Identify the stationary mechanical housing and the movable red lever.
- Preserve the original geometry and PBR textures.
- Do not replace the provided model with procedural primitives unless explicitly using a temporary development placeholder.

Expected scene structure:

- MetroWall
- InformationSign
- SwitchHousing
- LeverPivot
  - RedLever

The red lever must rotate independently around its central mechanical axis.

Do not assume that the imported model has correct mesh names, scale, orientation or pivot.

Create a configurable model adapter to handle these properties.

If the model contains the lever and housing as one merged mesh, report this clearly and document the required asset preparation. Do not rotate the entire mechanism as a substitute for lever animation.

## 4. Environment reconstruction

The provided Meshy model may only contain the mechanical switch assembly, without the surrounding subway wall.

Reconstruct the missing environment using Three.js geometry and photographic textures.

Use the supplied reference image as the primary visual direction.

The environment must include:

- Cream-colored painted metal subway wall.
- Subtle surface imperfections and scratches.
- Glossy fluorescent light reflections.
- Recessed mechanical switch housing.
- Original bilingual industrial sign.
- Red rotary switch handle.

Use a high-quality image texture or a separate decal for the sign to preserve accurate typography.

If a photographic background is used, remove the original switch from the background texture before placing the 3D model over it. Avoid duplicated geometry or visible baked-in lever artifacts.

Match the reference photograph as closely as possible.

Do not build an entire subway carriage unless necessary.

## 5. Camera and rendering

Create a fullscreen Three.js canvas.

Use a fixed front-facing perspective camera positioned close to the subway wall.

Composition:

- Information sign on the left.
- Rotary switch on the right.
- The wall fills the entire viewport.
- Preserve the proportions and visual hierarchy of the reference photograph.

The camera should feel like the eyes of a person standing inside a moving subway train.

Implement subtle procedural camera movement:

- Low-frequency horizontal sway.
- Small vertical vibrations.
- Minor rotational movement.
- Occasional irregular mechanical shaking.

Camera movement must be realistic and restrained.

Do not use OrbitControls in production.

Use physically based rendering, environment lighting, soft shadows, realistic material roughness, subtle ambient occlusion where appropriate and cinematic color grading.

Avoid exaggerated bloom, excessive depth of field, strong chromatic aberration and artificial neon lighting.

The initial scene must look photographic rather than stylized.

Support desktop and mobile viewport sizes. Keep both the sign and switch visible.

## 6. Entry experience

On the initial screen, display a minimal entry overlay.

Title:

NOISE SWITCH

Small description:

An interactive experience about silence.

Primary action:

ENTER

Explain discreetly that the camera is used for local hand tracking.

After the user presses ENTER:

- Initialize or resume AudioContext.
- Start the subway ambience.
- Request webcam access.
- Initialize MediaPipe Hand Landmarker.
- Reveal the subway scene.
- Display a temporary interaction hint.

Interaction hint:

Raise your hand.  
Grab the switch.  
Turn off the noise.

The hint should disappear automatically when the user starts interacting.

Do not request camera access before an explicit user action.

If camera permission is denied or unavailable, allow the experience to continue using mouse or touch.

## 7. Hand tracking

Implement real-time webcam hand tracking using MediaPipe Hand Landmarker.

Requirements:

- Track one hand.
- Support both left and right hands.
- Use VIDEO running mode.
- Process only new video frames.
- Keep webcam inference independent of the rendering loop.
- Target approximately 20–30 hand-tracking updates per second.
- Interpolate interaction coordinates between tracking updates.
- Prefer GPU inference when supported, with CPU fallback.
- Move inference into a Web Worker where supported and practical if it blocks rendering.
- Process all camera data locally.
- Never upload, record or store webcam footage.

Do not show the webcam feed in the production interface.

Implement a development debug mode that can display the camera feed, all 21 hand landmarks, gesture state and tracking performance.

Use the following landmarks:

- Wrist: 0
- Thumb tip: 4
- Index finger MCP: 5
- Index finger tip: 8
- Middle finger MCP: 9
- Pinky MCP: 17

Use the midpoint between the thumb and index fingertips as the virtual interaction pointer.

Mirror the horizontal coordinates to provide natural webcam interaction.

Apply EMA or One Euro Filter smoothing to reduce jitter.

Normalize pinch distance relative to palm size rather than relying on an absolute threshold.

Use separate pinch activation and release thresholds to prevent gesture flickering.

Handle temporary tracking loss gracefully.

## 8. Virtual hand interaction

Create a shared interaction controller for webcam, mouse and touch input.

Use Three.js Raycaster to detect interaction with the red lever.

Create an invisible, slightly oversized hit area around the lever to make grabbing easier.

Interaction sequence:

1. The user moves their hand toward the virtual lever.
2. The virtual pointer enters the lever hit area.
3. The lever becomes available for interaction.
4. The user pinches their thumb and index finger together.
5. The lever enters the grabbed state.
6. The user moves their hand in a circular motion around the lever center.
7. The lever follows the angular movement.
8. The lever reaches its final position and triggers the shutdown sequence.

Render a small, subtle virtual pointer only when necessary. Do not display a large hand skeleton in production.

Use a ray-plane intersection to map pointer movement onto the lever interaction plane.

Calculate the angle around the mechanical pivot using atan2.

Preserve the relative angular offset when the user initially grabs the lever.

Handle angle wrapping across the -PI / PI boundary.

The lever must not jump to a new angle when grabbed.

Requirements:

- Configurable rotation axis.
- Configurable rotation direction.
- Initial rotation: 0 degrees.
- Final rotation: 90 degrees.
- Smooth rotation damping.
- Mechanical resistance near the end of rotation.
- Magnetic snap into the final position.
- Trigger shutdown only once.
- Never rotate the stationary switch housing.

If the user releases the pinch before completing the rotation, smoothly return the lever to its initial position.

Mouse and touch interactions must use the same lever controller.

Provide a keyboard-accessible alternative.

## 9. Audio design

Sound is a critical part of the experience.

Use Web Audio API to create layered environmental audio.

Expected audio assets:

- metro-ambience.mp3
- rail-rumble.mp3
- metal-rattle.mp3
- lever-rotate.mp3
- lever-click.mp3
- crt-shutdown.mp3

Implement:

- Continuous subway ambience.
- Low-frequency train rumble.
- Occasional metallic vibrations.
- Subtle changes in volume and filtering.
- Mechanical friction while rotating the lever.
- A strong physical click when the lever reaches its final position.
- A short electronic CRT shutdown sound.

Avoid music.

Synchronize camera movement with the audio atmosphere where appropriate.

The transition from noise to silence must feel immediate and emotionally significant.

Use gain nodes to prevent unwanted audio discontinuities and clipping.

If audio assets are missing, report them clearly and provide a graceful fallback rather than silently failing.

## 10. CRT shutdown transition

Implement a fullscreen CRT shutdown effect without any external 3D television or monitor model.

Use Three.js TSL and a fullscreen post-processing pipeline.

The transition must operate on the rendered subway scene itself.

Implement an animation timeline:

0–100 ms:
- Lever reaches its final position.
- Mechanical click plays.
- Subway ambience rapidly stops.
- Hand tracking is disabled.

100–300 ms:
- Image brightness briefly increases.
- The entire scene collapses vertically toward the center of the screen.

300–500 ms:
- The remaining bright horizontal line contracts horizontally into a small glowing point.

500–800 ms:
- The glowing point fades out with a phosphor decay effect.

800–1500 ms:
- Almost complete darkness.
- The curved CRT glass surface becomes subtly visible.

After 1500 ms:
- The terminal cursor appears.
- The final message begins typing.

Avoid a generic opacity fade as the main transition.

The collapse should resemble an analog television being switched off.

Expose animation duration and intensity through configuration.

## 11. CRT terminal shader

After shutdown, the entire browser viewport should resemble the glass surface of a vintage curved CRT monitor.

Do not render a physical monitor frame, plastic casing, keyboard or surrounding room.

The user must feel as if their eyes are directly in front of the screen.

Implement the following effects using TSL:

- Barrel distortion.
- Curved screen edges.
- Dark rounded corners.
- Subtle glass reflections.
- Horizontal scanlines.
- Phosphor glow.
- RGB or monochrome phosphor mask.
- Very subtle chromatic aberration.
- Vignette.
- Low-intensity analog noise.
- Subtle temporal luminance variation.

Use a nearly black background with warm green or off-white phosphor text.

Render the terminal text to a CanvasTexture or a dedicated render target, then apply CRT distortion and post-processing to the entire terminal image.

The text must appear physically embedded inside the CRT display rather than placed as an ordinary HTML overlay above it.

Keep all effects subtle and readable.

Avoid excessive flicker, repeated flashes and aggressive glitch animations.

Respect prefers-reduced-motion.

## 12. Final terminal message

Use a retro monospace terminal font, such as PxPlus IBM VGA or VT323.

Position the message in the center of the screen.

Type characters sequentially with slightly randomized delays.

Add natural pauses between sentences.

Display the following exact message:

Connection lost.
Life found.

Go outside.
Touch grass.
Build a snowman.

Be human.

Keep a blinking block cursor at the end of the final message.

After the message is fully printed:

- Do not show any buttons.
- Do not show navigation.
- Do not show social media links.
- Do not show a restart action.
- Do not automatically reload the experience.
- Do not play any more audio.

The experience ends in silence.

The philosophical intention is to encourage the user to close the website and return to the physical world.

## 13. Application architecture

Use small, focused TypeScript modules and explicit lifecycle management.

Suggested project structure:

    src/
      main.ts
      styles.css
      config/
        experience.config.ts
      core/
        Experience.ts
        StateMachine.ts
        Renderer.ts
      scene/
        MetroScene.ts
        ModelLoader.ts
        ModelAdapter.ts
        Lighting.ts
        CameraMotion.ts
      input/
        InputController.ts
        HandTracker.ts
        GestureDetector.ts
        PointerInput.ts
        LandmarkFilter.ts
      interaction/
        LeverController.ts
      effects/
        ShutdownEffect.ts
        CRTShader.ts
        PostProcessing.ts
      audio/
        AudioManager.ts
      terminal/
        TerminalRenderer.ts
        Typewriter.ts
      ui/
        EntryOverlay.ts
        InteractionHint.ts
      debug/
        DebugPanel.ts
      utils/
        math.ts
      tests/
        GestureDetector.test.ts
        LeverController.test.ts
        StateMachine.test.ts

    public/
      models/
      textures/
      audio/
      fonts/
      mediapipe/

Use a simple finite state machine.

States:

- loading
- ready
- immersed
- grabbing
- shutdown
- offline
- error

Handle transitions explicitly.

Prevent repeated shutdown triggers, duplicate audio playback and multiple camera streams.

Avoid unnecessary global state and overengineering.

## 14. Performance and resource management

Target smooth rendering on modern desktop browsers.

Requirements:

- Limit device pixel ratio.
- Support responsive canvas resizing.
- Avoid unnecessary per-frame object allocations.
- Separate model loading, rendering and hand inference.
- Avoid processing duplicate webcam frames.
- Prefer compressed textures and geometry when provided.
- Preserve visual quality while optimizing performance.
- Support WebGL fallback where compatible with the selected WebGPU/TSL features.
- Provide a simpler visual fallback if advanced post-processing is unavailable.

After the shutdown transition:

- Stop all webcam MediaStream tracks.
- Stop the hand-tracking inference loop.
- Release MediaPipe resources.
- Stop subway audio.
- Dispose of unused scene geometry, materials and textures.
- Stop the main 3D scene render loop.
- Keep only the minimal rendering required by the terminal effect.

Pause unnecessary processing when the browser tab is hidden.

The website must not attempt to modify or disable the user's actual internet connection.

## 15. Development debug mode

Enable debug mode using a URL query parameter:

?debug=true

Include controls for:

- Camera position and rotation.
- Model scale and position.
- Lever pivot position.
- Lever rotation axis.
- Lever rotation direction.
- Current lever angle.
- Hand landmarks visualization.
- Pinch activation and release thresholds.
- Landmark smoothing.
- Gesture state.
- FPS.
- Hand inference time.
- Camera vibration intensity.
- Exposure.
- CRT curvature.
- Scanline intensity.
- Shutdown animation progress.
- Audio volume.
- Manual shutdown trigger.
- Experience reset.

The debug interface must never appear in the normal production experience.

## 16. Implementation workflow

Implement the project incrementally:

Phase 1:
- Initialize Vite and TypeScript.
- Inspect existing assets.
- Load the provided GLB model.
- Reconstruct the subway wall.
- Configure camera, lighting and materials.

Phase 2:
- Identify the movable lever.
- Configure the lever pivot.
- Implement mouse and touch rotation.
- Verify that only the red handle rotates.

Phase 3:
- Integrate MediaPipe.
- Implement hand tracking, smoothing and pinch detection.
- Connect hand input to the shared lever controller.

Phase 4:
- Implement environmental audio.
- Add procedural camera movement.
- Synchronize mechanical interaction and sound.

Phase 5:
- Implement CRT shutdown animation.
- Implement CRT terminal shader and typewriter effect.

Phase 6:
- Add responsive behavior, accessibility, fallbacks and debug mode.
- Optimize performance.
- Test the complete experience.

Complete and verify each phase before proceeding.

## 17. Deliverables and acceptance criteria

Deliver a working application, not just a prototype or implementation plan.

The following commands must work:

    npm install
    npm run dev
    npm run build
    npm run preview
    npm run test

Create a README.md containing:

- Project concept.
- Setup instructions.
- Required asset filenames.
- Model preparation instructions.
- Architecture overview.
- Hand-tracking implementation.
- CRT shader explanation.
- Debug mode instructions.
- Known limitations.
- Deployment instructions.

Run TypeScript checks, tests and a production build.

Test the experience with browser automation where possible. Simulate pointer and hand-landmark input when a physical webcam is unavailable. Clearly distinguish simulated tests from real camera testing.

Do not claim that missing assets, unsupported browser features or physical webcam interaction have been verified unless they actually have been tested.

The final result should be an atmospheric, minimalist, cinematic interactive artwork with no unnecessary UI.

Prioritize immersion, photographic realism, reliable interaction and the emotional contrast between noise and silence.
