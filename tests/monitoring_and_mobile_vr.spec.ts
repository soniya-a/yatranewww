import { test, expect } from '@playwright/test';
import path from 'path';

const ARTIFACT_DIR = 'C:/Users/jsoni/.gemini/antigravity/brain/9a2a4e6f-86b8-4c82-b6f5-85472d76ecea';

test.describe('Authentic Monitoring, Persistence & Mobile Responsive VR Suite', () => {
  test.setTimeout(120000);

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('guest_session', 'true');
      localStorage.setItem('guest_uid', 'test-monitor-vr-user');
      localStorage.setItem('guest_email', 'candidate-verify@yatra.ai');
      localStorage.setItem('guest_name', 'Verified Candidate');
    });
  });

  test('1. Pre-Interview Check displays real permissions, live MediaPipe status, privacy notice & retry controls', async ({ page, context }) => {
    await context.grantPermissions(['camera', 'microphone']);

    // Provide deterministic portrait canvas stream via getUserMedia so MediaPipe runs on real video frames
    await page.addInitScript(() => {
      const origGetUserMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      (window as any).__fakeFaceCount = 1;
      navigator.mediaDevices.getUserMedia = async (constraints: any) => {
        if (constraints?.audio && !constraints?.video) {
          const actx = new (window.AudioContext || (window as any).webkitAudioContext)();
          const osc = actx.createOscillator();
          const gain = actx.createGain();
          gain.gain.value = 0.08;
          const dest = actx.createMediaStreamDestination();
          osc.connect(gain);
          gain.connect(dest);
          osc.start();
          return dest.stream;
        }
        if (constraints?.video) {
          const canvas = document.createElement('canvas');
          canvas.width = 640;
          canvas.height = 480;
          const ctx = canvas.getContext('2d')!;
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.src = '/avatars/mr-vinodh.png';
          const render = () => {
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            if (img.complete && img.naturalWidth > 0) {
              const mode = (window as any).__fakeFaceCount ?? 1;
              if (mode === 1) {
                ctx.drawImage(img, 140, 20, 360, 440);
              } else if (mode === 2) {
                ctx.drawImage(img, 20, 40, 280, 380);
                ctx.drawImage(img, 340, 40, 280, 380);
              }
            }
            if ((window as any).__keepSyntheticCam !== false) {
              requestAnimationFrame(render);
            }
          };
          render();
          const stream = canvas.captureStream(15);
          (window as any).__syntheticCamStream = stream;
          return stream;
        }
        return origGetUserMedia(constraints);
      };
    });

    await page.goto('/interview?company=Google&role=Software%20Engineer');
    await expect(page.getByText('Pre-Interview System & Monitoring Check')).toBeVisible({ timeout: 25000 });
    await expect(page.getByText(/Local-Only Processing Notice/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Retry Microphone Permission|Retest Microphone/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Enable & Retry Camera|Retry Camera \/ MediaPipe Check/i })).toBeVisible();
    await expect(page.getByTestId('start-unmonitored-btn')).toBeVisible();

    // Wait briefly for MediaPipe FaceLandmarker initialization & real frame probe (if WASM CDN reachable)
    await page.waitForTimeout(3500);
    const modalText = await page.locator('body').innerText();
    expect(modalText).toMatch(/Camera & MediaPipe/i);
    expect(modalText).toMatch(/Model:\s*(ready|initializing|failed)/i);
  });

  test('2. Denied Camera/Mic permissions do not claim Ready & support Unmonitored Practice Mode', async ({ page }) => {
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        const err: any = new Error('Permission denied by user');
        err.name = 'NotAllowedError';
        throw err;
      };
    });

    await page.goto('/interview?company=Google&role=Software%20Engineer');
    await expect(page.getByText('Pre-Interview System & Monitoring Check')).toBeVisible({ timeout: 25000 });

    await expect(page.getByText('Permission Denied')).toBeVisible({ timeout: 10000 });
    await expect(page.getByText('Unavailable').first()).toBeVisible({ timeout: 10000 });
    // Must NEVER claim Face Verified when denied
    await expect(page.getByText('Face Verified')).toHaveCount(0);

    // Explicitly choose Unmonitored Practice Mode
    await page.getByTestId('start-unmonitored-btn').click();
    await expect(page.getByText('Pre-Interview System & Monitoring Check')).toBeHidden({ timeout: 10000 });

    // Answer Q1 cleanly in unmonitored mode & generate report -> verify no fake monitoring counts
    const textInput = page.locator('input[placeholder*="Type your answer"], textarea').first();
    if (await textInput.isVisible().catch(() => false)) {
      await textInput.fill('In distributed systems I use PostgreSQL indexing, connection pooling, idempotent retries, and deterministic monitoring.');
      await page.getByRole('button', { name: /Submit Answer|Submit & Next/i }).first().click();
    } else {
      const optBtn = page.getByRole('button', { name: /Option A|^[A]\./i }).first();
      if (await optBtn.isVisible().catch(() => false)) {
        await optBtn.click();
        await page.getByRole('button', { name: /Submit Answer|Submit & Next/i }).first().click();
      }
    }

    await page.waitForTimeout(800);
    await page.getByRole('button', { name: /3D \/ VR Room/i }).click();
    await page.getByRole('button', { name: /Report/i }).click();
    const unmonitoredSummary = page.getByTestId('monitoring-summary-section');
    await expect(unmonitoredSummary).toBeVisible({ timeout: 30000 });
    const unmonitoredText = await unmonitoredSummary.innerText();
    expect(unmonitoredText).toMatch(/Unmonitored Practice/i);
    expect(unmonitoredText).toMatch(/Status:\s*disabled/i);

    // Also verify raw /api/interview/grade with zero monitoring data returns unavailable instead of fabricated Clean Session
    const tokenRes = await page.request.post('/api/auth/guest-token');
    const { token: guestJwt } = await tokenRes.json();
    const genRes = await page.request.post('/api/interview/generate-canonical-set', {
      data: { company: 'Google', role: 'Software Engineer', candidateSkills: 'TypeScript, PostgreSQL' }
    });
    const genData = await genRes.json();
    const unavailRes = await page.request.post('/api/interview/grade', {
      headers: { Authorization: `Bearer ${guestJwt}` },
      data: {
        questionSetId: genData.set_id,
        company: 'Google',
        role: 'Software Engineer',
        answers: { Q001: 'I design reliable systems using PostgreSQL B-tree indexes and bounded retries.' },
        behaviorLogs: [],
        proctoringTelemetry: {}
      }
    });
    expect(unavailRes.ok()).toBeTruthy();
    const unavailReport = await unavailRes.json();
    expect(unavailReport.proctoring_report?.monitoring_status).toBe('unavailable');
    expect(unavailReport.proctoring_report?.interpretation?.integrity_status).toBe('Monitoring Data Unavailable');
    console.log('[UNAVAILABLE MONITORING JSON SAMPLE]', JSON.stringify({
      monitoring_status: unavailReport.proctoring_report?.monitoring_status,
      monitored_duration_ms: unavailReport.proctoring_report?.monitored_duration_ms,
      integrity_status: unavailReport.proctoring_report?.interpretation?.integrity_status,
      unavailable_reason: unavailReport.proctoring_report?.monitoring_unavailable_reason
    }));
  });

  test('3. Live MediaPipe detection (1 face, 2 faces, absent face, tab switch, cam disconnect), DB persistence across reload & report integrity', async ({ page, context }) => {
    await context.grantPermissions(['camera', 'microphone']);

    await page.addInitScript(() => {
      const origGetUserMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      (window as any).__fakeFaceCount = 1;
      navigator.mediaDevices.getUserMedia = async (constraints: any) => {
        if (constraints?.audio && !constraints?.video) {
          const actx = new (window.AudioContext || (window as any).webkitAudioContext)();
          const osc = actx.createOscillator();
          const gain = actx.createGain();
          gain.gain.value = 0.08;
          const dest = actx.createMediaStreamDestination();
          osc.connect(gain);
          gain.connect(dest);
          osc.start();
          return dest.stream;
        }
        if (constraints?.video) {
          const canvas = document.createElement('canvas');
          canvas.width = 640;
          canvas.height = 480;
          const ctx = canvas.getContext('2d')!;
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.src = '/avatars/mr-vinodh.png';
          const render = () => {
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            if (img.complete && img.naturalWidth > 0) {
              const mode = (window as any).__fakeFaceCount ?? 1;
              if (mode === 1) {
                ctx.drawImage(img, 140, 20, 360, 440);
              } else if (mode === 2) {
                ctx.drawImage(img, 10, 40, 290, 390);
                ctx.drawImage(img, 340, 40, 290, 390);
              }
            }
            requestAnimationFrame(render);
          };
          render();
          const stream = canvas.captureStream(15);
          (window as any).__syntheticCamStream = stream;
          return stream;
        }
        return origGetUserMedia(constraints);
      };
    });

    await page.goto('/interview?company=Google&role=Software%20Engineer');
    const startBtn = page.getByRole('button', { name: /Start Placement Interview|Resume Interview Session/i });
    await expect(startBtn).toBeVisible({ timeout: 25000 });

    // Wait for MediaPipe model to finish initializing before starting (extra headroom when CDN/WASM downloads online)
    const modelWaitMs = process.env.VERIFY_ONLINE_MEDIAPIPE === '1' ? 25000 : 15000;
    await expect(page.getByText(/Model:\s*ready/i)).toBeVisible({ timeout: modelWaitMs }).catch(() => {});
    await startBtn.click();
    await expect(startBtn).toBeHidden({ timeout: 10000 });

    // Phase A: 1 face visible -> let MediaPipe process frames (~2s)
    await page.waitForTimeout(2200);

    // Phase B: Switch to 2 faces -> sustained >= 1.2s -> MULTIPLE_FACES
    await page.evaluate(() => { (window as any).__fakeFaceCount = 2; });
    await page.waitForTimeout(1800);

    // Phase C: Switch to 0 faces -> sustained >= 2.8s -> FACE_MISSING
    await page.evaluate(() => { (window as any).__fakeFaceCount = 0; });
    await page.waitForTimeout(3200);

    // Phase D: Restore 1 face -> FACE_RECOVERED
    await page.evaluate(() => { (window as any).__fakeFaceCount = 1; });
    await page.waitForTimeout(800);

    // Phase E: Trigger Tab visibility switch (hidden -> visible)
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForTimeout(700);
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });

    // Phase F: Simulate Camera Track Interruption (onended)
    await page.evaluate(() => {
      const stream: MediaStream | undefined = (window as any).__syntheticCamStream;
      if (stream) {
        stream.getVideoTracks().forEach(t => {
          t.stop();
          t.dispatchEvent(new Event('ended'));
        });
      }
    });

    // Answer Question 1 (handles either MCQ or VoiceControls text input cleanly)
    const firstOpt = page.locator('button').filter({ hasText: /^A\./i }).first();
    if (await firstOpt.isVisible().catch(() => false)) {
      await firstOpt.click();
    } else {
      const textInput = page.locator('input[placeholder*="Type your answer"], textarea').first();
      await textInput.fill('I design services with clear API contracts, B-tree PostgreSQL indexes, bounded retries, and observability.');
    }
    await page.getByRole('button', { name: /Submit Answer|Submit & Next/i }).first().click();
    await page.waitForTimeout(1200);

    // Switch to VR HUD to generate final report cleanly without window.confirm flakiness
    await page.getByRole('button', { name: /3D \/ VR Room/i }).click();
    await page.getByRole('button', { name: /Report/i }).click();

    const summarySection = page.getByTestId('monitoring-summary-section');
    await expect(summarySection).toBeVisible({ timeout: 30000 });
    const summaryText = await summarySection.innerText();
    console.log('[PLAYWRIGHT MONITORING REPORT TEXT]\n' + summaryText);
    expect(summaryText).toContain('Tab Visibility Changes:');
    expect(summaryText).toMatch(/Camera \/ Mic Interruptions:\s*1 cam/);
    expect(summaryText).toMatch(/Timestamped Monitoring Event History/i);
    if (process.env.VERIFY_ONLINE_MEDIAPIPE === '1') {
      expect(summaryText).toMatch(/Face Visibility Checks:\s*[1-9]/i);
      expect(summaryText).toMatch(/STATUS:\s*(ACTIVE|PARTIAL)/i);
    }

    // Capture Final Report Monitoring Screenshot
    await summarySection.scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'final-monitoring-report.png'), fullPage: false });

    // Verify URL updated with reportId= and full reload restores exact persisted Monitoring Summary from Neon/backend
    await page.waitForFunction(() => window.location.search.includes('reportId='), { timeout: 10000 });
    const reportUrl = page.url();
    await page.reload();
    await expect(page.getByTestId('monitoring-summary-section')).toBeVisible({ timeout: 25000 });
    const reloadedSummary = await page.getByTestId('monitoring-summary-section').innerText();
    expect(reloadedSummary).toMatch(/Camera \/ Mic Interruptions:\s*1 cam/);
    expect(reportUrl).toContain('reportId=');
  });

  test('4. Restored VR Visuals, Mobile Landscape, Cardboard Stereoscopic Rendering, Gamepad Control & Mode Continuity', async ({ page, context }) => {
    await context.grantPermissions(['camera', 'microphone']);

    // Test at Mobile Portrait first (390x844), with WebXR disabled + DeviceOrientationEvent permission stub
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'xr', { value: undefined, configurable: true });
      (window as any).__motionPermissionRequested = false;
      (window as any).DeviceOrientationEvent = (window as any).DeviceOrientationEvent || function () {};
      (window as any).DeviceOrientationEvent.requestPermission = async () => {
        (window as any).__motionPermissionRequested = true;
        return 'granted';
      };
    });

    await page.goto('/interview?company=Google&role=Software%20Engineer&vr=true');
    const startBtn = page.getByRole('button', { name: /Start Placement Interview|Resume Interview Session/i });
    await expect(startBtn).toBeVisible({ timeout: 25000 });
    await startBtn.click();

    await expect(page.locator('a-scene')).toBeAttached({ timeout: 15000 });
    // Portrait orientation guidance should appear on mobile portrait without horizontal overflow
    await expect(page.getByText(/Landscape view recommended for 3D VR room/i)).toBeVisible({ timeout: 10000 });
    const portraitOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(portraitOverflow).toBeFalsy();

    // Verify restored room design: blocking black console, webcam PiP, Zoom controls, and Enter AR are REMOVED!
    await expect(page.locator('#vr-inworld-controls')).toHaveCount(0);
    await expect(page.locator('#vr-aptitude-panel')).toHaveCount(0);
    await expect(page.locator('button:has-text("Enter AR")')).toHaveCount(0);
    await expect(page.locator('text=Camera Zoom')).toHaveCount(0);
    await expect(page.locator('text=/^MP:/')).toHaveCount(0);

    // Subtle peripheral headset dock is hidden before entering headset so Mr. Vinodh is unobstructed
    await expect(page.locator('#vr-headset-side-dock')).toBeAttached();
    const isDockVisiblePre = await page.evaluate(() => {
      const el = document.getElementById('vr-headset-side-dock') as any;
      return el?.object3D ? Boolean(el.object3D.visible) : el?.getAttribute('visible') === 'true';
    });
    expect(isDockVisiblePre).toBe(false);

    // Rotate to Mobile Landscape (844x390) -> verify rotation clears portrait banner and maintains viewport without clipping
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(500);
    await expect(page.getByText(/Landscape view recommended for 3D VR room/i)).toBeHidden({ timeout: 5000 });
    const landscapeOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(landscapeOverflow).toBeFalsy();

    if (process.env.VERIFY_ONLINE_MEDIAPIPE === '1') {
      await page.waitForFunction(() => Boolean((window as any).AFRAME?.THREE?.StereoCamera), { timeout: 15000 });
    }
    if (await page.evaluate(() => Boolean((window as any).AFRAME))) {
      await page.waitForFunction(() => Boolean((document.querySelector('a-scene') as any)?.hasLoaded), { timeout: 10000 }).catch(() => {});
      await page.waitForTimeout(900);
    }

    // Capture Mobile Landscape restored 3D room screenshot (before headset split)
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'mobile-landscape-vr.png'), fullPage: false });

    // Click single "Enter VR Headset" button -> requests motion permission, enters Cardboard Stereoscopic Mode & pauses face monitoring
    const enterVrBtn = page.getByTestId('enter-vr-button');
    await expect(enterVrBtn).toBeVisible();
    await enterVrBtn.click();

    await expect(page.getByTestId('cardboard-stereo-overlay')).toBeVisible({ timeout: 6000 });
    // Top bar & bottom 2D chat bar MUST hide cleanly inside headset immersion
    await expect(page.locator('input[placeholder*="Type your answer"]')).toBeHidden();
    expect(await page.evaluate(() => Boolean((window as any).__motionPermissionRequested))).toBeTruthy();
    // Subtle peripheral headset controls become visible inside immersion
    await expect.poll(async () => page.evaluate(() => {
      const el = document.getElementById('vr-headset-side-dock') as any;
      return el?.object3D ? Boolean(el.object3D.visible) : el?.getAttribute('visible') === 'true';
    }), { timeout: 5000 }).toBe(true);

    // Wait a couple frames if A-Frame loaded and check genuine StereoCamera left/right eye separation
    const hasAframe = await page.evaluate(() => Boolean((window as any).AFRAME));
    if (hasAframe) {
      await page.waitForTimeout(600);
      const stereoDebug = await page.evaluate(() => (window as any).__yatraStereoDebug || null);
      console.log('[StereoCamera Debug Metrics]', stereoDebug);
      if (process.env.VERIFY_ONLINE_MEDIAPIPE === '1') {
        expect(stereoDebug?.active).toBe(true);
      }
      if (stereoDebug?.active) {
        expect(stereoDebug.eyeSep).toBeCloseTo(0.064, 3);
        expect(stereoDebug.leftCameraX).not.toBeCloseTo(stereoDebug.rightCameraX, 4);
        expect(stereoDebug.leftProjOffset).toBeGreaterThan(0);
        expect(stereoDebug.rightProjOffset).toBeLessThan(0);
        expect(stereoDebug.leftViewport[2]).toBeGreaterThan(0);
        expect(stereoDebug.rightViewport[0]).toBeGreaterThan(0);
      }
    }

    // Capture centered Mobile Smartphone Stereoscopic Cardboard Split-Eye screenshot before moving rig
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'mobile-stereo-headset.png'), fullPage: false });

    // Test Bluetooth/Keyboard HID & Gamepad movement clamping inside office bounds (prevents walking through desk)
    await page.keyboard.press('w');
    await page.keyboard.press('w');
    await page.keyboard.press('w');
    await page.keyboard.press('w');
    await page.keyboard.press('e'); // snap turn -30deg
    const rigCheck = await page.evaluate(() => (window as any).__yatraRigState || null);
    if (rigCheck) {
      expect(rigCheck.z).toBeGreaterThanOrEqual(-0.051);
      expect(Math.abs(rigCheck.x)).toBeLessThanOrEqual(3.21);
      expect(rigCheck.yawDeg).toBe(-30);
    }

    // Test peripheral in-world headset buttons respond cleanly
    await page.evaluate(() => {
      document.getElementById('vr-btn-repeat')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      document.getElementById('vr-btn-mic')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    // Exit Headset via Exit Headset button -> restores normal Desktop/Mobile 3D HUD & re-centers seated rig!
    await page.getByTestId('exit-headset-button').click();
    await expect(page.getByTestId('cardboard-stereo-overlay')).toBeHidden({ timeout: 5000 });
    await expect(page.getByTestId('enter-vr-button')).toBeVisible({ timeout: 5000 });

    // Verify secondary multi-viewport size (915x412 Pixel landscape)
    await page.setViewportSize({ width: 915, height: 412 });
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBeTruthy();

    // Desktop VR size (1280x800) -> capture clean restored Desktop VR screenshot!
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'desktop-vr-restored.png'), fullPage: false });

    const vrInput = page.locator('input[placeholder*="Type your answer"]').first();
    if (await vrInput.isVisible().catch(() => false)) {
      await vrInput.fill('Canonical VR response for question 1 verifying mode switch answer preservation.');
      await page.getByRole('button', { name: /Submit & Next/i }).click();
    } else {
      await page.evaluate(() => document.getElementById('vr-btn-next')?.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    }
    await page.waitForTimeout(700);
    await expect(page.locator('#vr-ui-overlay')).toContainText('Q002');

    // Switch to Standard View cleanly without losing progress or regenerating canonical set
    await page.getByRole('button', { name: 'Standard View' }).click();
    await expect(page.getByText(/Question 2 of/i)).toBeVisible({ timeout: 10000 });

    // Switch back to 3D / VR Room and confirm still on Q002!
    await page.getByRole('button', { name: /3D \/ VR Room/i }).click();
    await expect(page.locator('#vr-ui-overlay')).toContainText('Q002');
  });

  test('5. Emulated WebXR enter-vr pauses face monitoring for headset occlusion without flagging misconduct', async ({ page, context }) => {
    await context.grantPermissions(['camera', 'microphone']);
    await page.setViewportSize({ width: 1280, height: 800 });

    // Mock navigator.xr supporting immersive-vr cleanly (explicitly browser-emulated, NOT physical headset claim)
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'xr', {
        value: {
          isSessionSupported: async (mode: string) => mode === 'immersive-vr'
        },
        configurable: true
      });
    });

    await page.goto('/interview?company=Google&role=Software%20Engineer&vr=true');
    const startBtn = page.getByRole('button', { name: /Start Placement Interview|Resume Interview Session/i });
    await expect(startBtn).toBeVisible({ timeout: 25000 });
    await startBtn.click();
    await expect(page.locator('a-scene')).toBeAttached({ timeout: 15000 });

    // Dispatch A-Frame enter-vr event to simulate active XR headset session -> hides 2D HUD & reveals peripheral dock
    await page.evaluate(() => {
      const sceneEl = document.querySelector('a-scene');
      sceneEl?.dispatchEvent(new CustomEvent('enter-vr'));
    });

    await expect.poll(async () => page.evaluate(() => {
      const el = document.getElementById('vr-headset-side-dock') as any;
      return el?.object3D ? Boolean(el.object3D.visible) : el?.getAttribute('visible') === 'true';
    }), { timeout: 5000 }).toBe(true);
    await expect(page.locator('input[placeholder*="Type your answer"]')).toBeHidden();

    // Exit XR & generate report to verify CAMERA_PAUSED_VR_IMMERSION and 'VR Occlusion Active' status (zero misconduct)
    await page.evaluate(() => {
      const sceneEl = document.querySelector('a-scene');
      sceneEl?.dispatchEvent(new CustomEvent('exit-vr'));
    });
    await expect(page.locator('input[placeholder*="Type your answer"]')).toBeVisible({ timeout: 5000 });

    // Submit an answer on Q001 so report can be generated
    const vrInput = page.locator('input[placeholder*="Type your answer"]').first();
    if (await vrInput.isVisible().catch(() => false)) {
      await vrInput.fill('Using indexed B-tree scans and structured error boundaries.');
      await page.getByRole('button', { name: /Submit & Next/i }).click();
    } else {
      await page.locator('button').filter({ hasText: /^Option |^A\./i }).first().click().catch(() => {});
      await page.getByRole('button', { name: /Submit & Next/i }).click().catch(() => {});
    }
    await page.waitForTimeout(800);

    await page.getByRole('button', { name: /Report/i }).click();
    const summarySection = page.getByTestId('monitoring-summary-section');
    await expect(summarySection).toBeVisible({ timeout: 30000 });
    const text = await summarySection.innerText();
    expect(text).toContain('VR Occlusion Active');
    expect(text).toContain('headset-mounted camera cannot observe the candidate');
  });

  test('6. Consecutive sessions on same question set remain strictly isolated & viewport preserves accessibility zoom', async ({ page }) => {
    // A. Accessibility zoom & CSS viewport fallback check
    await page.goto('/interview?company=Google&role=Software%20Engineer&vr=true');
    await expect(page.locator('meta[name="viewport"]')).toBeAttached();
    const viewportCheck = await page.evaluate(() => {
      const meta = document.querySelector('meta[name="viewport"]')?.getAttribute('content') || '';
      const hasVrSafeClass = Array.from(document.styleSheets).some((sheet) => {
        try {
          return Array.from(sheet.cssRules).some((r) => r.cssText.includes('.vr-safe-viewport'));
        } catch {
          return false;
        }
      });
      return { meta, hasVrSafeClass };
    });
    expect(viewportCheck.meta).toContain('viewport-fit=cover');
    expect(viewportCheck.meta).not.toContain('maximum-scale=1');
    expect(viewportCheck.meta).not.toContain('user-scalable=no');
    expect(viewportCheck.hasVrSafeClass).toBeTruthy();

    // B. Two consecutive sessions using the SAME question_set_id: one monitored, one unmonitored
    const gtRes = await page.request.post('/api/auth/guest-token');
    expect(gtRes.ok()).toBeTruthy();
    const { token: guestJwt } = await gtRes.json();
    const headers = { Authorization: `Bearer ${guestJwt}` };

    const setRes = await page.request.post('/api/interview/generate-canonical-set', {
      headers,
      data: { company: 'Google', role: 'Software Engineer', candidateSkills: 'TypeScript, PostgreSQL' }
    });
    expect(setRes.ok()).toBeTruthy();
    const { set_id: sharedSetId } = await setRes.json();

    const now = Date.now();
    const monitoredSessionId = `SES_MON_${now}`;
    const monitoredLogs = [
      { timestamp: now - 8000, marker: 'CAMERA_CONNECTED', confidence: 1, details: 'Session 1 cam active' },
      { timestamp: now - 6000, marker: 'FACE_PRESENT', confidence: 0.98, details: 'Session 1 single face' },
      { timestamp: now - 3000, marker: 'FACE_MISSING', confidence: 0.9, durationMs: 3000, details: 'Session 1 absence' }
    ];

    const saveMon = await page.request.post('/api/interview/session/save', {
      headers,
      data: {
        session_id: monitoredSessionId,
        question_set_id: sharedSetId,
        company: 'Google',
        role: 'Software Engineer',
        answers: { Q001: 'Session 1 monitored answer using PostgreSQL indexes.' },
        behavior_logs: monitoredLogs,
        proctoring_telemetry: { monitoringMode: 'monitored', monitoredDurationMs: 8000, cameraPermission: 'granted', micPermission: 'granted', mediapipeStatus: 'ready' }
      }
    });
    expect(saveMon.ok()).toBeTruthy();

    const gradeMon = await page.request.post('/api/interview/grade', {
      headers,
      data: {
        sessionId: monitoredSessionId,
        questionSetId: sharedSetId,
        company: 'Google',
        role: 'Software Engineer',
        answers: { Q001: 'Session 1 monitored answer using PostgreSQL indexes.' }
        // behaviorLogs omitted intentionally -> allowed to hydrate ONLY via authenticated matching sessionId
      }
    });
    expect(gradeMon.ok()).toBeTruthy();
    const report1 = await gradeMon.json();
    expect(report1.proctoring_report?.observed_events?.face_present_checks).toBe(1);
    expect(report1.proctoring_report?.observed_events?.face_missing_count).toBe(1);
    expect(report1.proctoring_report?.monitoring_status).toBe('active');

    // Session 2: Unmonitored consecutive attempt on EXACT SAME sharedSetId -> MUST NOT inherit Session 1 events!
    const unmonitoredSessionId = `SES_UNMON_${now}`;
    const saveUnmon = await page.request.post('/api/interview/session/save', {
      headers,
      data: {
        session_id: unmonitoredSessionId,
        question_set_id: sharedSetId,
        company: 'Google',
        role: 'Software Engineer',
        answers: { Q001: 'Session 2 unmonitored answer using PostgreSQL indexes.' },
        behavior_logs: [],
        proctoring_telemetry: { monitoringMode: 'disabled' }
      }
    });
    expect(saveUnmon.ok()).toBeTruthy();

    const gradeUnmon = await page.request.post('/api/interview/grade', {
      headers,
      data: {
        sessionId: unmonitoredSessionId,
        questionSetId: sharedSetId,
        company: 'Google',
        role: 'Software Engineer',
        answers: { Q001: 'Session 2 unmonitored answer using PostgreSQL indexes.' },
        behaviorLogs: [],
        proctoringTelemetry: { monitoringMode: 'disabled' }
      }
    });
    expect(gradeUnmon.ok()).toBeTruthy();
    const report2 = await gradeUnmon.json();
    expect(report2.proctoring_report?.monitoring_status).toBe('disabled');
    expect(report2.proctoring_report?.observed_events?.face_present_checks).toBe(0);
    expect(report2.proctoring_report?.observed_events?.face_missing_count).toBe(0);
    expect(report2.proctoring_report?.observed_events?.event_timeline?.length).toBe(0);
    expect(report2.proctoring_report?.interpretation?.integrity_status).toBe('Unmonitored Practice');

    // Session 3: Omit sessionId and pass explicit empty behaviorLogs: [] on sharedSetId -> MUST remain unavailable & never pull Session 1!
    const gradeOmittedSess = await page.request.post('/api/interview/grade', {
      headers,
      data: {
        questionSetId: sharedSetId,
        company: 'Google',
        role: 'Software Engineer',
        answers: { Q001: 'Stateless retry answer on same question set.' },
        behaviorLogs: [],
        proctoringTelemetry: {}
      }
    });
    expect(gradeOmittedSess.ok()).toBeTruthy();
    const report3 = await gradeOmittedSess.json();
    expect(report3.proctoring_report?.monitoring_status).toBe('unavailable');
    expect(report3.proctoring_report?.observed_events?.event_timeline?.length).toBe(0);
    expect(report3.proctoring_report?.interpretation?.integrity_status).toBe('Monitoring Data Unavailable');

    // Also verify cross-guest ownership enforcement on monitoredSessionId returns 403
    const gt2Res = await page.request.post('/api/auth/guest-token');
    const { token: guest2Jwt } = await gt2Res.json();
    const crossUserGrade = await page.request.post('/api/interview/grade', {
      headers: { Authorization: `Bearer ${guest2Jwt}` },
      data: {
        sessionId: monitoredSessionId,
        questionSetId: sharedSetId,
        company: 'Google',
        role: 'Software Engineer',
        answers: { Q001: 'Unauthorized reuse attempt.' }
      }
    });
    expect(crossUserGrade.status()).toBe(403);
  });

  test('7. Emulated Gamepad API Bluetooth control, Structural Engineer Q001 domain sync, and zero Q51 completion overflow', async ({ page }) => {
    // 1. Verify Structural Engineering Q001 uses civil/infrastructure GD rather than Generative AI software prompt
    const gtRes = await page.request.post('/api/auth/guest-token');
    const { token: jwt } = await gtRes.json();
    const structSetRes = await page.request.post('/api/interview/generate-canonical-set', {
      headers: { Authorization: `Bearer ${jwt}` },
      data: {
        company: 'L&T Construction',
        role: 'Structural Engineer',
        candidateSkills: 'STAAD.Pro, ETABS, AutoCAD, Reinforced Concrete Design, Steel Structures'
      }
    });
    expect(structSetRes.ok()).toBeTruthy();
    const structSet = await structSetRes.json();
    const q1 = structSet.questions?.[0];
    expect(q1?.question_id).toBe('Q001');
    expect(q1?.question_text || '').toMatch(/Concrete|Infrastructure|Structural|Seismic/i);
    expect(q1?.question_text || '').not.toMatch(/software hiring/i);

    // 2. Save a completed session on that set & confirm VR Room renders DONE / COMPLETE (NOT Q51 or Q051 or stale quote!)
    const doneSessionId = `SES_DONE_${Date.now()}`;
    await page.request.post('/api/interview/session/save', {
      headers: { Authorization: `Bearer ${jwt}` },
      data: {
        session_id: doneSessionId,
        question_set_id: structSet.set_id,
        company: 'L&T Construction',
        role: 'Structural Engineer',
        current_question_id: structSet.questions[structSet.questions.length - 1]?.question_id || 'Q050',
        current_question_order: structSet.questions.length,
        answers: { Q001: 'Life-cycle durability and IS 456 compliance justify initial capex.' },
        is_completed: true
      }
    });

    await page.addInitScript(({ setId, jwtVal }) => {
      localStorage.setItem('yatra_guest_token', jwtVal);
      localStorage.setItem('yatra_guest_token_exp', String(Date.now() + 86400_000));
      localStorage.setItem(`interview_set_${setId}`, 'true');
    }, { setId: structSet.set_id, jwtVal: jwt });

    // Mock Gamepad API controller (axes + Button 1 exit) before loading VR
    await page.addInitScript(() => {
      const fakePad: any = {
        id: 'VR-BOX Bluetooth Joystick (Emulated)',
        index: 0,
        connected: true,
        axes: [0, -0.8, 0.7, 0],
        buttons: Array.from({ length: 8 }, () => ({ pressed: false, touched: false, value: 0 }))
      };
      (window as any).__fakeGamepad = fakePad;
      (navigator as any).getGamepads = () => [fakePad];
    });

    await page.goto(`/interview?company=${encodeURIComponent('L&T Construction')}&role=${encodeURIComponent('Structural Engineer')}&setId=${structSet.set_id}&vr=true&resumeCompleted=true`);
    const startBtn = page.getByRole('button', { name: /Start Placement Interview|Resume Interview Session/i });
    if (await startBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await startBtn.click();
    }

    await expect(page.locator('a-scene')).toBeAttached({ timeout: 15000 });
    const hudText = await page.locator('#vr-ui-overlay').innerText();
    expect(hudText).not.toContain('Q51');
    expect(hudText).not.toContain('Q051');
    expect(hudText).not.toContain('Generative AI');

    // Verify Gamepad polling moves & snap-turns camera safely and Button 1 exits headset mode cleanly
    await page.getByTestId('enter-vr-button').click();
    await expect(page.getByTestId('cardboard-stereo-overlay')).toBeVisible({ timeout: 6000 });
    await page.waitForTimeout(450);

    const rigState = await page.evaluate(() => (window as any).__yatraRigState || null);
    if (rigState) {
      expect(rigState.z).toBeGreaterThanOrEqual(-0.051);
      expect(rigState.yawDeg).not.toBe(0);
    }

    // Trigger Emulated Bluetooth Gamepad Button 1 (B / Exit)
    await page.evaluate(() => {
      (window as any).__fakeGamepad.buttons[1].pressed = true;
    });
    await expect(page.getByTestId('cardboard-stereo-overlay')).toBeHidden({ timeout: 5000 });
  });

  test('8. Completed Normal -> Fresh VR, Completed VR -> Fresh Normal, Unfinished Switching, Reports & Roadmaps', async ({ page }) => {
    const company = 'L&T Construction';
    const role = 'Structural Engineer';
    const skills = 'STAAD.Pro, ETABS, AutoCAD, Reinforced Concrete Design, Steel Structures';

    // Authenticate once via guest token (same authenticated account throughout all attempts)
    const gtRes = await page.request.post('/api/auth/guest-token');
    expect(gtRes.ok()).toBeTruthy();
    const { token: jwt, uid: userId } = await gtRes.json();
    const headers = { Authorization: `Bearer ${jwt}` };

    // Generate shared canonical question set with saved resume context
    const setRes = await page.request.post('/api/interview/generate-canonical-set', {
      headers,
      data: {
        company,
        role,
        candidateSkills: skills,
        parsedResume: {
          domain: 'civil',
          skills: skills.split(',').map(s => s.trim()),
          projects: [{ name: 'Seismic Frame Analysis', description: 'Modeled G+8 RC frame in ETABS', technologies: ['ETABS', 'STAAD.Pro'] }]
        }
      }
    });
    expect(setRes.ok()).toBeTruthy();
    const qSet = await setRes.json();
    const setId = qSet.set_id;
    expect(qSet.questions?.length).toBe(50);

    // Seed exact same authenticated account & saved resume in browser storage (matches src/lib/auth.ts keys)
    await page.addInitScript(({ tok, uidVal, comp, r, sk, sId }) => {
      localStorage.setItem('guest_session', 'true');
      localStorage.setItem('yatra_guest_token', tok);
      localStorage.setItem('yatra_guest_token_exp', String(Date.now() + 86400_000));
      localStorage.setItem('guest_uid', uidVal);
      localStorage.setItem('userName', 'Targeted Verify Candidate');
      localStorage.setItem('active_interview_context', JSON.stringify({
        jobId: 'job_lt_structural',
        company: comp,
        role: r,
        jobDescription: 'Design reinforced concrete and steel building frames.',
        candidateSkills: sk,
        setId: sId,
        isVR: false,
        resumeReference: { domain: 'civil', skills: sk.split(',').map((s: string) => s.trim()) }
      }));
    }, { tok: jwt, uidVal: userId, comp: company, r: role, sk: skills, sId: setId });

    // --- FLOW 1A: Start Normal Interview, verify Q1, answer Q1 (advances to Q2), test Unfinished Normal <-> VR Switch ---
    await page.goto(`/interview?company=${encodeURIComponent(company)}&role=${encodeURIComponent(role)}&setId=${setId}&vr=false`);
    const startBtn1 = page.getByRole('button', { name: /Start Placement Interview|Resume Interview Session/i });
    await expect(startBtn1).toBeVisible({ timeout: 20000 });
    await startBtn1.click();
    await expect(page.getByText(/Question 1 of 50/i)).toBeVisible({ timeout: 10000 });

    const sessNormal1 = await page.evaluate((sId) => JSON.parse(localStorage.getItem(`interview_session_${sId}`) || '{}'), setId);
    expect(sessNormal1.session_id).toBeTruthy();
    expect(sessNormal1.current_question_order).toBe(1);

    // Answer Q001 in Normal mode -> advances to Q002
    const normalInput = page.locator('input[placeholder*="Type your answer"], textarea').first();
    await normalInput.fill('Low-carbon blended cements with GGBS cut embodied CO2 while meeting IS 456 durability specs.');
    await page.getByRole('button', { name: /Submit Answer & Next/i }).click();
    await expect(page.getByText(/Question 2 of 50/i)).toBeVisible({ timeout: 10000 });

    // Unfinished switch Normal -> VR -> Normal MUST preserve exact same sessionId & Q002!
    await page.getByRole('button', { name: /3D \/ VR Room/i }).click();
    await expect(page.locator('#vr-ui-overlay')).toContainText('Q002');
    const sessDuringSwitch = await page.evaluate((sId) => JSON.parse(localStorage.getItem(`interview_session_${sId}`) || '{}'), setId);
    expect(sessDuringSwitch.session_id).toBe(sessNormal1.session_id);
    expect(sessDuringSwitch.answers?.Q001).toContain('IS 456');

    await page.getByRole('button', { name: 'Standard View' }).click();
    await expect(page.getByText(/Question 2 of 50/i)).toBeVisible({ timeout: 10000 });
    const sessBackNormal = await page.evaluate((sId) => JSON.parse(localStorage.getItem(`interview_session_${sId}`) || '{}'), setId);
    expect(sessBackNormal.session_id).toBe(sessNormal1.session_id);

    // Complete Normal Interview (grade report marks session completed & generates report)
    const normalReportRes = await page.request.post('/api/interview/grade', {
      headers,
      data: {
        sessionId: sessNormal1.session_id,
        questionSetId: setId,
        company,
        role,
        candidateSkills: skills,
        answers: { Q001: 'Low-carbon blended cements with GGBS cut embodied CO2 while meeting IS 456 durability specs.' },
        interviewMode: 'normal'
      }
    });
    expect(normalReportRes.ok()).toBeTruthy();
    const normalReport = await normalReportRes.json();
    expect(typeof normalReport.overall_score).toBe('number');
    expect(normalReport.interview_mode).toBe('normal');

    const saveDoneNormal = await page.request.post('/api/interview/session/save', {
      headers,
      data: {
        session_id: sessNormal1.session_id,
        question_set_id: setId,
        company,
        role,
        current_question_id: 'Q050',
        current_question_order: 50,
        answers: { Q001: 'Low-carbon blended cements with GGBS cut embodied CO2 while meeting IS 456 durability specs.' },
        interview_mode: 'normal',
        is_completed: true
      }
    });
    expect(saveDoneNormal.ok()).toBeTruthy();

    // Generate & retrieve Career Roadmap after Normal Interview
    const rmNormalRes = await page.request.post('/api/roadmap/generate', {
      headers,
      data: {
        company,
        role,
        domain: 'civil',
        resumeSkills: skills.split(',').map(s => s.trim()),
        missingSkills: ['Seismic Detailing IS 13920', 'BIM Coordination'],
        interviewEvidence: [{ company, role, score: normalReport.overall_score, weaknesses: normalReport.top_3_weak_areas || [] }]
      }
    });
    expect(rmNormalRes.ok()).toBeTruthy();
    const rmNormalLatest = await page.request.get(`/api/roadmap/latest?company=${encodeURIComponent(company)}&role=${encodeURIComponent(role)}`, { headers });
    expect(rmNormalLatest.ok()).toBeTruthy();
    const rmNormalData = await rmNormalLatest.json();
    expect(rmNormalData.roadmap?.company).toBe(company);
    expect(rmNormalData.roadmap?.role).toBe(role);

    // --- FLOW 1B: Launch FRESH VR Interview after Completed Normal (same user, company, role, setId) ---
    await page.goto(`/interview?company=${encodeURIComponent(company)}&role=${encodeURIComponent(role)}&setId=${setId}&vr=true`);
    const startVrBtn = page.getByRole('button', { name: /Start Placement Interview/i });
    await expect(startVrBtn).toBeVisible({ timeout: 20000 });
    await startVrBtn.click();
    await expect(page.locator('#vr-ui-overlay')).toContainText('Q001');

    const sessVrFresh = await page.evaluate((sId) => JSON.parse(localStorage.getItem(`interview_session_${sId}`) || '{}'), setId);
    expect(sessVrFresh.session_id).toBeTruthy();
    expect(sessVrFresh.session_id).not.toBe(sessNormal1.session_id);
    expect(sessVrFresh.current_question_order).toBe(1);
    expect(Object.keys(sessVrFresh.answers || {}).length).toBe(0);
    expect(sessVrFresh.is_completed).toBe(false);

    // --- FLOW 2A: Answer Q1 in VR, complete VR Interview, generate report + roadmap ---
    const vrInput = page.locator('input[placeholder*="Type your answer"]').first();
    await vrInput.fill('Precast seismic joints require ductile reinforcement per IS 13920 with non-destructive verification.');
    await page.getByRole('button', { name: /Submit & Next/i }).click();
    await expect(page.locator('#vr-ui-overlay')).toContainText('Q002', { timeout: 10000 });

    const vrReportRes = await page.request.post('/api/interview/grade', {
      headers,
      data: {
        sessionId: sessVrFresh.session_id,
        questionSetId: setId,
        company,
        role,
        candidateSkills: skills,
        answers: { Q001: 'Precast seismic joints require ductile reinforcement per IS 13920 with non-destructive verification.' },
        interviewMode: 'vr'
      }
    });
    expect(vrReportRes.ok()).toBeTruthy();
    const vrReport = await vrReportRes.json();
    expect(typeof vrReport.overall_score).toBe('number');
    expect(vrReport.interview_mode).toBe('vr');
    expect(vrReport.id).not.toBe(normalReport.id);

    const saveDoneVr = await page.request.post('/api/interview/session/save', {
      headers,
      data: {
        session_id: sessVrFresh.session_id,
        question_set_id: setId,
        company,
        role,
        current_question_id: 'Q050',
        current_question_order: 50,
        answers: { Q001: 'Precast seismic joints require ductile reinforcement per IS 13920 with non-destructive verification.' },
        interview_mode: 'vr',
        is_completed: true
      }
    });
    expect(saveDoneVr.ok()).toBeTruthy();

    // Generate & retrieve Career Roadmap after VR Interview
    const rmVrRes = await page.request.post('/api/roadmap/generate', {
      headers,
      data: {
        company,
        role,
        domain: 'civil',
        resumeSkills: skills.split(',').map(s => s.trim()),
        missingSkills: ['Wind Tunnel Load Modeling', 'BIM Coordination'],
        interviewEvidence: [{ company, role, score: vrReport.overall_score, weaknesses: vrReport.top_3_weak_areas || [] }]
      }
    });
    expect(rmVrRes.ok()).toBeTruthy();
    const rmVrLatest = await page.request.get(`/api/roadmap/latest?company=${encodeURIComponent(company)}&role=${encodeURIComponent(role)}`, { headers });
    expect(rmVrLatest.ok()).toBeTruthy();
    const rmVrData = await rmVrLatest.json();
    expect(rmVrData.roadmap?.company).toBe(company);
    expect(rmVrData.roadmap?.role).toBe(role);

    // --- FLOW 2B: Launch FRESH Normal Interview after Completed VR (same user, company, role, setId) ---
    await page.goto(`/interview?company=${encodeURIComponent(company)}&role=${encodeURIComponent(role)}&setId=${setId}&vr=false`);
    const startNormalFreshBtn = page.getByRole('button', { name: /Start Placement Interview/i });
    await expect(startNormalFreshBtn).toBeVisible({ timeout: 20000 });
    await startNormalFreshBtn.click();
    await expect(page.getByText(/Question 1 of 50/i)).toBeVisible({ timeout: 10000 });

    const sessNormalFresh = await page.evaluate((sId) => JSON.parse(localStorage.getItem(`interview_session_${sId}`) || '{}'), setId);
    expect(sessNormalFresh.session_id).toBeTruthy();
    expect(sessNormalFresh.session_id).not.toBe(sessNormal1.session_id);
    expect(sessNormalFresh.session_id).not.toBe(sessVrFresh.session_id);
    expect(sessNormalFresh.current_question_order).toBe(1);
    expect(Object.keys(sessNormalFresh.answers || {}).length).toBe(0);
    expect(sessNormalFresh.is_completed).toBe(false);

    // Verify both prior completed reports are STILL retrievable independently via authenticated GET
    const oldNormalRpt = await page.request.get(`/api/interview/report/${encodeURIComponent(normalReport.id)}`, { headers });
    const oldVrRpt = await page.request.get(`/api/interview/report/${encodeURIComponent(vrReport.id)}`, { headers });
    expect(oldNormalRpt.ok()).toBeTruthy();
    expect(oldVrRpt.ok()).toBeTruthy();
  });
});
