// @ts-nocheck
import { useEffect, useState, useRef, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Mic, MicOff, Video, VideoOff, Clock, Send, Loader2, Award, ClipboardCheck, Sparkles, Check, CheckCircle, ChevronRight, BookOpen, AlertCircle, Sun, Volume2, Smartphone, Layers, Radio, Maximize2, Minimize2, Shield, RotateCcw, Code } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { supabase } from '../lib/supabase';
import { getAuthToken } from '../lib/auth';
import { VRScene } from "../components/VRScene";
import { GeminiLiveClient } from '../lib/geminiLiveClient';
import {
  retrieveActiveInterviewContext,
  persistActiveInterviewContext,
  purgeLegacyUnscopedKeys
} from '../lib/interview/interviewContext';
import { InterviewHeader } from '../components/interview/InterviewHeader';
import { AIInterviewerCard } from '../components/interview/AIInterviewerCard';
import { CanonicalQuestionCard } from '../components/interview/CanonicalQuestionCard';
import { QuestionSourceCard } from '../components/interview/QuestionSourceCard';
import { AITranscriptCard } from '../components/interview/AITranscriptCard';
import { CandidateTranscriptCard } from '../components/interview/CandidateTranscriptCard';
import { VoiceControls } from '../components/interview/VoiceControls';
import { QuestionQueue } from '../components/interview/QuestionQueue';
import { BehaviorObserver, BehaviorLog, ObserverStatusSnapshot } from '../lib/interview/behaviorObserver';

const INTERVIEWERS = [
  {
    id: "vinodh",
    name: "Mr. Vinodh — Hiring Manager",
    role: "Hiring Manager & Engineering Director",
    url: "/avatars/mr-vinodh.png",
    desc: "Executive hiring manager conducting the interview opposite you.",
    img: "👨‍💼"
  },
  {
    id: "marcus",
    name: "Marcus - Executive Recruiter",
    role: "VP of Talent Acquisition",
    url: "https://models.readyplayer.me/6487e41b9e07fb317075c3ef.glb",
    desc: "Age 35. Evaluates executive presence and technical depth.",
    img: "👨‍💼"
  },
  {
    id: "elena",
    name: "Elena - Corporate Recruiter",
    role: "Senior Enterprise Talent Acquisition",
    url: "https://models.readyplayer.me/658b449ff1dc12dc4a20f924.glb", // Using a professional female RPM model as a placeholder since real photorealistic GLBs aren't readily available via CDN
    desc: "Age 32. Professional, friendly. Evaluates candidates for Google/Microsoft-tier enterprise roles.",
    img: "👩‍💼"
  },
  {
    id: "samantha",
    name: "Samantha Recruiter",
    role: "Lead Tech Talent Specialist",
    url: "https://models.readyplayer.me/64b54e7d1872df82a7f5a9e3.glb",
    desc: "Provides rigorous feedback on system scaling and candidate capabilities",
    img: "👧"
  },
  {
    id: "sarah",
    name: "Sarah Miller",
    role: "Senior Director of People Strategy",
    url: "https://models.readyplayer.me/64b54e7d1872df82a7f5a9e3.glb",
    desc: "Focuses on corporate alignment, cultural integrity, and deep systems engineering",
    img: "👩‍💼"
  },
  {
    id: "james",
    name: "James Thorne",
    role: "Principal Infrastructure Architect",
    url: "https://models.readyplayer.me/6347f8ba1688d0b28fc0bbff.glb",
    desc: "Direct systems veteran focusing on scalability and production architecture",
    img: "👨"
  }
];

const ROUNDS = [
  { key: "self-introduction", label: "Self-Introduction Round", desc: "First impressions, career goals, and personal pitch" },
  { key: "aptitude", label: "Aptitude Round", desc: "Mathematical puzzles, dynamic logic, and reasoning speed" },
  { key: "technical", label: "Technical Round", desc: "Database models, design patterns, and core development" },
  { key: "coding", label: "Coding / DSA Round", desc: "Algorithmic problem solving, complexity analysis, and live coding" },
  { key: "project", label: "Project Discussion Round", desc: "Architecture breakdowns, bottlenecks, and hosting budgets" },
  { key: "hr", label: "HR Round", desc: "Cultural alignment, conflict management, and workplace scenario checks" }
];

// Predefined 6 Futuristic Interview Modes for Room Transformation
const INTERVIEW_MODES = [
  {
    id: "google",
    company: "Google",
    role: "Software Engineer",
    theme: {
      primaryColor: "#0ea5e9", // Sky blue focus
      brandColors: ["#4285F4", "#EA4335", "#FBBC05", "#34A853"],
      accentGlow: "rgba(66, 133, 244, 0.25)",
      boardroomStyle: "Corporate Platinum",
      skyColor: "#bfdbfe",
      lightColor: "#f0fdf4",
      lightIntensity: 1.3,
      daylightName: "Active Daylight",
      officeMurmurPitch: 1.0,
      wallTextureColor: "#f8fafc",
      floorColor: "#e2e8f0",
      deskColor: "#0f172a"
    },
    mentorTip: "Focus on Google's three pillars: massive scale, performance complexity, and Googliness.",
    pastScore: 71,
    pastFocus: "System Design",
    welcomeMemory: "Welcome back! In your session last week, your systems scale score was 71%. Today, let's push for 90% by optimizing caching layers."
  },
  {
    id: "microsoft",
    company: "Microsoft",
    role: "AI Engineer",
    theme: {
      primaryColor: "#2563eb",
      brandColors: ["#F25022", "#7FBA00", "#00A1F1", "#FFB900"],
      accentGlow: "rgba(0, 161, 241, 0.25)",
      boardroomStyle: "Azure Executive",
      skyColor: "#e0f2fe",
      lightColor: "#eff6ff",
      lightIntensity: 1.25,
      daylightName: "Azure Twilight",
      officeMurmurPitch: 0.9,
      wallTextureColor: "#f1f5f9",
      floorColor: "#cbd5e1",
      deskColor: "#1e293b"
    },
    mentorTip: "Microsoft appreciates deep systems integration, practical cloud migration (Azure), and clear architectural trade-offs.",
    pastScore: 68,
    pastFocus: "Machine Learning Pipelines",
    welcomeMemory: "Good to see you again! Last time, we flagged custom model scheduling on Azure as a gap. Let's aim to ace the model orchestration segment."
  },
  {
    id: "amazon",
    company: "Amazon",
    role: "SDE",
    theme: {
      primaryColor: "#f97316",
      brandColors: ["#FF9900", "#146B93"],
      accentGlow: "rgba(255, 153, 0, 0.25)",
      boardroomStyle: "Leadership Woodwork",
      skyColor: "#fef3c7",
      lightColor: "#fffbeb",
      lightIntensity: 1.15,
      daylightName: "Warm Warehouse Sunset",
      officeMurmurPitch: 1.1,
      wallTextureColor: "#fafaf9",
      floorColor: "#d6d3d1",
      deskColor: "#451a03"
    },
    mentorTip: "Always frame your answers with the STAR method and anchor to Amazon's 16 Leadership Principles.",
    pastScore: 74,
    pastFocus: "Leadership Principles (LP)",
    welcomeMemory: "Welcome back. In our last mock run, your Customer Obsession answers were rated 74%. Today, let's weave in bias for action and deep ownership."
  },
  {
    id: "openai",
    company: "OpenAI",
    role: "Research Intern",
    theme: {
      primaryColor: "#ec4899",
      brandColors: ["#000000", "#ffffff"],
      accentGlow: "rgba(236, 72, 153, 0.3)",
      boardroomStyle: "Monochrome Concrete",
      skyColor: "#1e1b4b",
      lightColor: "#fbf7ff",
      lightIntensity: 0.85,
      daylightName: "Cyber-Night 2040-2050",
      officeMurmurPitch: 0.8,
      wallTextureColor: "#111827",
      floorColor: "#1f2937",
      deskColor: "#030712"
    },
    mentorTip: "Dive deep into modern machine learning concepts: tokenization, attention complexity, and reinforcement learning.",
    pastScore: 65,
    pastFocus: "Transformer Architecture Depth",
    welcomeMemory: "Welcome! Our research nodes tracked your previous AI engineering attempt at 65%. Let's target deep attention complexity scaling today."
  },
  {
    id: "startup",
    company: "Startup",
    role: "Founder Interview",
    theme: {
      primaryColor: "#22c55e",
      brandColors: ["#22C55E", "#00ffcc"],
      accentGlow: "rgba(34, 197, 94, 0.25)",
      boardroomStyle: "Hacker Garage",
      skyColor: "#fef08a",
      lightColor: "#f0fdf4",
      lightIntensity: 1.05,
      daylightName: "Hacker Dawn",
      officeMurmurPitch: 1.25,
      wallTextureColor: "#1c1917",
      floorColor: "#292524",
      deskColor: "#22c55e"
    },
    mentorTip: "Founders look for high agency, multi-functional resourcefulness, and extreme speed of execution over boilerplate optimization.",
    pastScore: 70,
    pastFocus: "High Agency & Product MVP Focus",
    welcomeMemory: "Welcome back! In our previous founder pitch, you scored 70%. Let's accelerate today. Focus on rapid release and user-first metrics."
  },
  {
    id: "pm",
    company: "Product Manager",
    role: "Interview",
    theme: {
      primaryColor: "#a855f7",
      brandColors: ["#A855F7", "#ec4899"],
      accentGlow: "rgba(168, 85, 247, 0.25)",
      boardroomStyle: "Silicon Kanban Lounge",
      skyColor: "#fae8ff",
      lightColor: "#fdf4ff",
      lightIntensity: 1.2,
      daylightName: "Fluid Purple Morning",
      officeMurmurPitch: 1.0,
      wallTextureColor: "#f5f3ff",
      floorColor: "#ddd6fe",
      deskColor: "#4c1d95"
    },
    mentorTip: "Structure your product design questions using metrics: HEAR/AARRR. Build clear wireframes conceptually.",
    pastScore: 73,
    pastFocus: "North Star Metric Selection",
    welcomeMemory: "Great to have you back! Last time, your North Star Metric articulation reached 73%. Let's secure 85%+ today with user empathy framework."
  }
];

function isQuestionEcho(candidateText: string, activeQuestionText: string): boolean {
  if (!candidateText || !activeQuestionText) return false;
  const normCand = candidateText.toLowerCase().replace(/[^a-z0-9]/g, ' ').trim();
  const normQ = activeQuestionText.toLowerCase().replace(/[^a-z0-9]/g, ' ').trim();
  if (normCand.length < 5) return false;
  if (normQ.includes(normCand) && normCand.length > 15) return true;
  if (normCand.includes(normQ)) return true;
  const qWords = new Set(normQ.split(/\s+/).filter(w => w.length > 3));
  if (qWords.size === 0) return false;
  const candWords = normCand.split(/\s+/).filter(w => w.length > 3);
  let overlap = 0;
  for (const w of candWords) {
    if (qWords.has(w)) overlap++;
  }
  return candWords.length > 0 && (overlap / candWords.length) > 0.65;
}

export default function Interview() {
  const navigate = useNavigate();
  const location = useLocation();

  // 1. First, parse URL search parameters
  const queryParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const queryJobId = queryParams.get('jobId') || '';
  const querySetId = queryParams.get('setId') || '';
  const queryCompany = queryParams.get('company') || '';
  const queryRole = queryParams.get('role') || '';
  const queryVR = queryParams.get('vr');
  const queryReportId = queryParams.get('reportId') || '';
  const queryResumeCompleted = queryParams.get('resumeCompleted') === 'true';

  // 2. React Router location state
  const state = (location.state || {}) as any;

  // 3. Fallback to scoped storage ONLY if it matches the requested company/role (prevent cross-company session bleed)
  const rawScopedContext = retrieveActiveInterviewContext(queryJobId || state.jobId || null);
  const requestedCompany = (queryCompany || state.company || '').trim();
  const requestedRole = (queryRole || state.role || '').trim();
  const isScopedContextCompatible = Boolean(
    rawScopedContext &&
    (!requestedCompany || (rawScopedContext.company || '').trim().toLowerCase() === requestedCompany.toLowerCase()) &&
    (!requestedRole || (rawScopedContext.role || '').trim().toLowerCase() === requestedRole.toLowerCase())
  );
  const scopedContext = isScopedContextCompatible ? rawScopedContext : null;

  // 4. Resolve exact Job Context with zero hardcoded TCS / Software Engineer fallbacks
  const targetJobId = queryJobId || state.jobId || scopedContext?.jobId || '';
  const targetCompany = (queryCompany || state.company || scopedContext?.company || '').trim();
  const targetRole = (queryRole || state.role || scopedContext?.role || '').trim();
  const targetJobDescription = state.jobDescription || scopedContext?.jobDescription || '';
  const candidateSkills = state.candidateSkills || scopedContext?.candidateSkills || 'React, TypeScript, Python, SQL';

  // 5. Retrieve parsed resume / candidate profile from location state, scoped storage, or local storage
  const parsedResume = useMemo(() => {
    if (state.resumeReference) return state.resumeReference;
    if (scopedContext?.resumeReference) return scopedContext.resumeReference;
    if (typeof window !== 'undefined') {
      try {
        const storedProfile = localStorage.getItem("yatra_candidate_profile");
        if (storedProfile) return JSON.parse(storedProfile);
        const storedParse = localStorage.getItem("yatra_parse_result");
        if (storedParse) return JSON.parse(storedParse);
      } catch (e) {
        console.warn("[Interview] Failed to read stored resume profile:", e);
      }
    }
    return null;
  }, [state.resumeReference, scopedContext?.resumeReference]);

  // Canonical InterviewQuestionSet ID
  const [activeSetId, setActiveSetId] = useState<string>(() => {
    return querySetId || state.setId || scopedContext?.setId || '';
  });

  // VR Mode: Strictly false unless explicitly requested as true in URL or state
  const [isVRActive, setIsVRActive] = useState<boolean>(() => {
    if (queryVR === 'true') return true;
    if (queryVR === 'false') return false;
    if (state.isVR !== undefined) return Boolean(state.isVR);
    if (scopedContext?.isVR !== undefined) return Boolean(scopedContext.isVR);
    return false;
  });

  // Track session ID for persistence across reloads
  const [sessionId, setSessionId] = useState<string>(() => {
    const querySessionId = queryParams.get('sessionId');
    return querySessionId || '';
  });

  // Lifecycle state management: LOADING | READY | ERROR | NO_CONTEXT
  const [interviewState, setInterviewState] = useState<'LOADING' | 'READY' | 'ERROR' | 'NO_CONTEXT'>(() => {
    if (!targetCompany && !targetRole && !activeSetId && !querySetId && !state.setId && !scopedContext?.setId && !queryReportId) {
      return 'NO_CONTEXT';
    }
    return 'LOADING';
  });
  const [errorMessage, setErrorMessage] = useState<string>('');

  useEffect(() => {
    purgeLegacyUnscopedKeys();
  }, []);

  // Determine active company configuration mode on boot
  const [currentMode, setCurrentMode] = useState(() => {
    const comp = (targetCompany || '').toLowerCase();
    const found = INTERVIEW_MODES.find(m => comp.includes(m.id) || m.company.toLowerCase().includes(comp));
    return found || INTERVIEW_MODES[0];
  });

  // Daylight options: morning, noon, sunset, night
  const [daylightMode, setDaylightMode] = useState<'morning' | 'noon' | 'sunset' | 'night'>('morning');

  // VR Floor Style setup options: wood | tiles
  const [floorStyle, setFloorStyle] = useState<'wood' | 'tiles'>('wood');

  // Real-time computed speech cadence (zero fabricated confidence/eye-contact telemetry)
  const [metrics, setMetrics] = useState({
    speakingSpeed: 0,
    fillerCount: 0
  });

  const [mentorAdvice, setMentorAdvice] = useState("");
  const [recapMessage, setRecapMessage] = useState("");

  useEffect(() => {
    if (isVRActive) {
      const checkVR = () => {
        if (typeof window !== 'undefined' && (window as any).AFRAME) {

          return true;
        }
        return false;
      };

      if (!checkVR()) {
        let count = 0;
        const interval = setInterval(() => {
          count++;
          if (checkVR() || count > 15) {
            clearInterval(interval);
          }
        }, 500);
        return () => clearInterval(interval);
      }
    }
  }, [isVRActive]);

  // Optional prior assessment context (only shown if a real local score exists; never invented)
  useEffect(() => {
    const saved = localStorage.getItem("latest_grade_score");
    if (saved) {
      const prevScore = parseInt(saved, 10);
      if (!Number.isNaN(prevScore)) {
        setRecapMessage(`Your last recorded assessment score was ${prevScore}%.`);
        return;
      }
    }
    setRecapMessage("");
  }, [currentMode]);

  // Premium Web Audio Spatial Synthesizer Engine
  const playSpatialAudioPing = (panValue: number, frequency = 440, type: 'sine' | 'triangle' | 'sine-long' = 'sine') => {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = audioContextRef.current || new AudioContextClass();
      if (!audioContextRef.current) audioContextRef.current = ctx;

      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();

      let pannerNode;
      if (ctx.createStereoPanner) {
        pannerNode = ctx.createStereoPanner();
        pannerNode.pan.setValueAtTime(panValue, ctx.currentTime);
      } else {
        pannerNode = ctx.createGain();
      }

      osc.type = type === 'sine-long' ? 'sine' : type;
      osc.frequency.setValueAtTime(frequency, ctx.currentTime);

      if (type === 'sine-long') {
        gainNode.gain.setValueAtTime(0.001, ctx.currentTime);
        gainNode.gain.linearRampToValueAtTime(0.06, ctx.currentTime + 0.1);
        gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.2);
      } else {
        gainNode.gain.setValueAtTime(0.001, ctx.currentTime);
        gainNode.gain.linearRampToValueAtTime(0.04, ctx.currentTime + 0.05);
        gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
      }

      osc.connect(gainNode);
      gainNode.connect(pannerNode);
      pannerNode.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + (type === 'sine-long' ? 1.5 : 0.5));
    } catch (err) {
      console.warn("Spatial audio synthesis failed:", err);
    }
  };

  const playElevatorChime = () => {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = audioContextRef.current || new AudioContextClass();
      if (!audioContextRef.current) audioContextRef.current = ctx;

      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      // Elevator stands far to the left (panned left: -0.95)
      const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
      if (ctx.createStereoPanner) {
        (panner as StereoPannerNode).pan.setValueAtTime(-0.95, ctx.currentTime);
      }

      const now = ctx.currentTime;

      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.frequency.setValueAtTime(554.37, now); // C#5
      gain1.gain.setValueAtTime(0.001, now);
      gain1.gain.linearRampToValueAtTime(0.05, now + 0.1);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.8);

      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.frequency.setValueAtTime(440, now + 0.25); // A4
      gain2.gain.setValueAtTime(0.001, now + 0.25);
      gain2.gain.linearRampToValueAtTime(0.05, now + 0.35);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 1.2);

      osc1.connect(gain1);
      gain1.connect(panner);

      osc2.connect(gain2);
      gain2.connect(panner);

      panner.connect(ctx.destination);

      osc1.start(now);
      osc1.stop(now + 1.0);

      osc2.start(now + 0.25);
      osc2.stop(now + 1.5);
    } catch (e) {
      console.warn("Elevator chime synthesis failed:", e);
    }
  };

  const playKeyboardClick = () => {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = audioContextRef.current || new AudioContextClass();
      if (!audioContextRef.current) audioContextRef.current = ctx;
      if (ctx.state === 'suspended') ctx.resume();

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      const freq = 1200 + Math.random() * 400;
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.008, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    } catch (e) { }
  };

  const updateMentorAdvice = (text: string) => {
    setMentorAdvice(text);
    // AI Companion stands to the right (panned right: 0.85)
    // High pitch sci-fi chime
    playSpatialAudioPing(0.85, 880, 'sine');
  };

  // Interview Multi-Round State Engine
  const [selectedInterviewer, setSelectedInterviewer] = useState(INTERVIEWERS[0]);
  const [geminiLiveClient, setGeminiLiveClient] = useState<GeminiLiveClient | null>(null);
  const hasAnnouncedInitialQuestionRef = useRef(false);
  const [isListeningSTT, setIsListeningSTT] = useState(false);
  const [currentRoundIndex, setCurrentRoundIndex] = useState(0);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);

  // Custom entrance variables for corporate boardroom walk-in
  const [entranceState, setEntranceState] = useState<'unstarted' | 'door-opening' | 'walking' | 'seated'>('seated');
  const [doorRotationY, setDoorRotationY] = useState(0); // 0 = closed, -90 = open
  const [cameraRigPos, setCameraRigPos] = useState({ x: 0, y: 0, z: 1.45 }); // starts outside the door
  const [questions, setQuestions] = useState<any[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({}); // structure: { "Q001": answerString }
  const [codeAnswers, setCodeAnswers] = useState<Record<string, string>>({});
  const [codeExecutionResults, setCodeExecutionResults] = useState<Record<string, any>>({});
  const [assessmentError, setAssessmentError] = useState<string | null>(null);
  const [activeReportId, setActiveReportId] = useState<string>('');

  const [isMicOn, setIsMicOn] = useState(false);
  const isMicOnRef = useRef(false);
  const [liveInterimTranscript, setLiveInterimTranscript] = useState('');
  const [liveFinalTranscript, setLiveFinalTranscript] = useState('');
  const [timeLeft, setTimeLeft] = useState(45 * 60); // 45 minute total timer
  const [cameraZ, setCameraZ] = useState(1.5);
  const [showTips, setShowTips] = useState(true);

  // Pre-interview Instructions, Hardware Verification & Authentic Monitoring State
  const [showPreInterviewModal, setShowPreInterviewModal] = useState<boolean>(true);
  const [showVREvidenceModal, setShowVREvidenceModal] = useState<boolean>(false);
  const [showVrCodeModal, setShowVrCodeModal] = useState<boolean>(false);
  const isGradingRef = useRef(false);
  const [monitoringMode, setMonitoringMode] = useState<'monitored' | 'disabled'>('monitored');
  const [micPermissionStatus, setMicPermissionStatus] = useState<'checking' | 'granted' | 'denied'>('checking');
  const [micAudioLevel, setMicAudioLevel] = useState<number>(0);
  const [micInputDetected, setMicInputDetected] = useState<boolean>(false);
  const [cameraPermissionStatus, setCameraPermissionStatus] = useState<'checking' | 'granted' | 'denied'>('checking');
  const [precheckFaceStatus, setPrecheckFaceStatus] = useState<'waiting' | 'visible' | 'not_detected' | 'multiple_faces' | 'model_failed'>('waiting');
  const [observerStatus, setObserverStatus] = useState<ObserverStatusSnapshot>({
    modelStatus: 'uninitialized',
    delegate: null,
    initError: null,
    isObserving: false,
    isPausedForVR: false,
    visibleFaceCount: 0,
    headPose: 'unknown',
    inferenceSuccessCount: 0,
    inferenceErrorCount: 0,
    lastFrameAt: null
  });
  const [browserCaps, setBrowserCaps] = useState({
    mediaDevices: typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia),
    webgl: false,
    speechRecognition: typeof window !== 'undefined' && Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition),
    webxrApi: typeof navigator !== 'undefined' && Boolean((navigator as any).xr),
    webxrImmersiveVR: 'checking' as 'checking' | 'supported' | 'unsupported'
  });

  // Mobile Responsive VR, Cardboard Stereoscopic Headset & WebXR Mode State
  const vrRootRef = useRef<HTMLDivElement | null>(null);
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() => typeof window !== 'undefined' ? window.innerWidth < 1024 : false);
  const [isPortrait, setIsPortrait] = useState<boolean>(() => typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false);
  const [isFullscreenMobile, setIsFullscreenMobile] = useState<boolean>(false);
  const [isCardboardStereo, setIsCardboardStereo] = useState<boolean>(false);
  const [isWebXRImmersed, setIsWebXRImmersed] = useState<boolean>(false);
  const [lensDistortionEnabled, setLensDistortionEnabled] = useState<boolean>(false);
  const [connectedGamepadName, setConnectedGamepadName] = useState<string | null>(null);
  const [stereoRuntimeStatus, setStereoRuntimeStatus] = useState<{ active: boolean; eyeSep?: number; reason?: string }>({ active: false });
  const vrHeadsetUsedRef = useRef<boolean>(false);
  const wasNativeFullscreenRef = useRef<boolean>(false);
  const isHeadsetImmersed = Boolean(isWebXRImmersed || isCardboardStereo);
  const monitoringStartMsRef = useRef<number | null>(null);
  const monitoredDurationAccumRef = useRef<number>(0);

  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const micProbeCleanupRef = useRef<(() => void) | null>(null);
  const micMonitorStreamRef = useRef<MediaStream | null>(null);

  // Live Camera & Screen Share state for candidate monitoring
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [activeStream, setActiveStream] = useState<MediaStream | null>(null);
  const activeStreamRef = useRef<MediaStream | null>(null);
  useEffect(() => { activeStreamRef.current = activeStream; }, [activeStream]);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [screenSharePermissionStatus, setScreenSharePermissionStatus] = useState<'not_requested' | 'granted' | 'denied'>('not_requested');
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  useEffect(() => { screenStreamRef.current = screenStream; }, [screenStream]);
  const screenShareStartRef = useRef<number | null>(null);
  const tabHiddenSinceRef = useRef<number | null>(null);

  const stopMicProbe = () => {
    if (micProbeCleanupRef.current) {
      micProbeCleanupRef.current();
      micProbeCleanupRef.current = null;
    }
  };

  const startMicProbe = (stream: MediaStream) => {
    stopMicProbe();
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) {
        stream.getTracks().forEach(t => t.stop());
        return;
      }
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      let raf = 0;
      let closed = false;

      stream.getAudioTracks().forEach(track => {
        track.onended = () => {
          setBehaviorLogs(prev => [
            ...prev,
            { timestamp: Date.now(), marker: 'MIC_DISCONNECTED', confidence: 1.0, details: 'Microphone audio track ended unexpectedly' }
          ]);
        };
      });

      const tick = () => {
        if (closed) return;
        analyser.getByteTimeDomainData(dataArray);
        let sumSq = 0;
        for (let i = 0; i < dataArray.length; i++) {
          const norm = (dataArray[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / dataArray.length);
        const pct = Math.min(100, Math.round(rms * 420));
        setMicAudioLevel(pct);
        if (pct >= 4) setMicInputDetected(true);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);

      micProbeCleanupRef.current = () => {
        closed = true;
        cancelAnimationFrame(raf);
        try { source.disconnect(); } catch { }
        try { ctx.close(); } catch { }
        stream.getTracks().forEach(t => t.stop());
      };
    } catch {
      stream.getTracks().forEach(t => t.stop());
    }
  };

  // Re-attach camera video stream cleanly across Normal/VR/Pre-check mounts
  useEffect(() => {
    if (videoRef.current && activeStream) {
      videoRef.current.srcObject = activeStream;
      videoRef.current.play?.().catch(() => { });
    }
    if (previewVideoRef.current && activeStream) {
      previewVideoRef.current.srcObject = activeStream;
      previewVideoRef.current.play?.().catch(() => { });
    }
  }, [isVRActive, activeStream, showPreInterviewModal, isCameraOn]);

  // Request & Retry Permissions with Real Device Status
  const requestMicPermission = async () => {
    setMicPermissionStatus('checking');
    setMicAudioLevel(0);
    setMicInputDetected(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setMicPermissionStatus('granted');
      startMicProbe(stream);
    } catch (err) {
      console.warn("Microphone permission denied:", err);
      setMicPermissionStatus('denied');
      stopMicProbe();
    }
  };

  const attachCameraTrackListeners = (stream: MediaStream) => {
    stream.getVideoTracks().forEach(track => {
      track.onended = () => {
        setIsCameraOn(false);
        setPrecheckFaceStatus('waiting');
        setBehaviorLogs(prev => [
          ...prev,
          {
            timestamp: Date.now(),
            marker: 'CAMERA_DISCONNECTED',
            confidence: 1.0,
            details: 'Webcam video track ended or disconnected unexpectedly'
          }
        ]);
      };
    });
  };

  const requestCameraPermission = async () => {
    setCameraPermissionStatus('checking');
    setPrecheckFaceStatus('waiting');
    try {
      if (activeStreamRef.current) {
        activeStreamRef.current.getVideoTracks().forEach(t => t.stop());
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }
      });
      attachCameraTrackListeners(stream);
      setActiveStream(stream);
      setIsCameraOn(true);
      setCameraPermissionStatus('granted');
      setMonitoringMode('monitored');
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play?.().catch(() => { });
      }
      if (previewVideoRef.current) {
        previewVideoRef.current.srcObject = stream;
        previewVideoRef.current.play?.().catch(() => { });
      }
      await behaviorObserverRef.current?.initialize();
    } catch (err) {
      console.warn("Camera access denied:", err);
      setIsCameraOn(false);
      setCameraPermissionStatus('denied');
      setPrecheckFaceStatus('waiting');
    }
  };

  const requestScreenSharePermission = async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getDisplayMedia) {
      setScreenSharePermissionStatus('denied');
      return;
    }
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const now = Date.now();
      screenShareStartRef.current = now;
      setScreenStream(displayStream);
      setIsScreenSharing(true);
      setScreenSharePermissionStatus('granted');
      setBehaviorLogs(prev => [
        ...prev,
        { timestamp: now, marker: 'SCREEN_SHARE_STARTED', confidence: 1.0, details: 'Screen sharing started via getDisplayMedia' }
      ]);

      displayStream.getVideoTracks().forEach(track => {
        track.onended = () => {
          const endTs = Date.now();
          const dur = screenShareStartRef.current ? endTs - screenShareStartRef.current : undefined;
          setIsScreenSharing(false);
          setScreenStream(null);
          setBehaviorLogs(prev => [
            ...prev,
            {
              timestamp: endTs,
              marker: 'SCREEN_SHARE_STOPPED',
              confidence: 1.0,
              durationMs: dur,
              details: `Screen sharing track ended after ${dur ? Math.round(dur / 1000) + 's' : 'active session'}`
            }
          ]);
        };
      });
    } catch (err) {
      console.warn("Screen share permission denied or cancelled:", err);
      setIsScreenSharing(false);
      setScreenSharePermissionStatus('denied');
    }
  };

  // Track tab visibility changes and window focus interruptions with timestamps & durations
  useEffect(() => {
    const handleVisibilityChange = () => {
      const now = Date.now();
      if (document.visibilityState === 'hidden') {
        tabHiddenSinceRef.current = now;
        setBehaviorLogs(prev => [
          ...prev,
          { timestamp: now, marker: 'TAB_HIDDEN', confidence: 1.0, details: 'Candidate switched away from interview browser tab' }
        ]);
      } else if (document.visibilityState === 'visible' && tabHiddenSinceRef.current) {
        const awayMs = now - tabHiddenSinceRef.current;
        tabHiddenSinceRef.current = null;
        setBehaviorLogs(prev => [
          ...prev,
          {
            timestamp: now,
            marker: 'TAB_VISIBLE',
            confidence: 1.0,
            durationMs: awayMs,
            details: `Candidate returned to interview tab after ${Math.round(awayMs / 1000)}s`
          }
        ]);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const toggleCamera = async () => {
    if (isCameraOn && activeStream) {
      behaviorObserverRef.current?.stopObserving();
      activeStream.getVideoTracks().forEach(t => {
        t.onended = null;
        t.stop();
      });
      setActiveStream(null);
      setIsCameraOn(false);
      setCameraPermissionStatus('denied');
      setBehaviorLogs(prev => [
        ...prev,
        { timestamp: Date.now(), marker: 'CAMERA_DISCONNECTED', confidence: 1.0, details: 'Candidate toggled camera off' }
      ]);
    } else {
      await requestCameraPermission();
    }
  };

  const releaseAllMonitoringResources = () => {
    if (monitoringStartMsRef.current !== null) {
      monitoredDurationAccumRef.current += Math.max(0, Date.now() - monitoringStartMsRef.current);
      monitoringStartMsRef.current = null;
    }
    stopMicProbe();
    behaviorObserverRef.current?.dispose();
    if (activeStreamRef.current) {
      activeStreamRef.current.getTracks().forEach(t => {
        t.onended = null;
        t.stop();
      });
      setActiveStream(null);
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach(t => {
        t.onended = null;
        t.stop();
      });
      setScreenStream(null);
      setIsScreenSharing(false);
    }
    if (micMonitorStreamRef.current) {
      micMonitorStreamRef.current.getTracks().forEach(t => {
        t.onended = null;
        t.stop();
      });
      micMonitorStreamRef.current = null;
    }
    setIsCameraOn(false);
  };

  // Behavior Observation & Real MediaPipe Status Snapshot
  const [behaviorLogs, setBehaviorLogs] = useState<BehaviorLog[]>([]);
  const behaviorObserverRef = useRef<BehaviorObserver | null>(null);

  useEffect(() => {
    behaviorObserverRef.current = new BehaviorObserver(
      (log) => {
        setBehaviorLogs((prev) => [...prev, log]);
        console.log("[Behavior Observation]", log);
      },
      (status) => {
        setObserverStatus(status);
      }
    );
    behaviorObserverRef.current.initialize();

    return () => {
      releaseAllMonitoringResources();
    };
  }, []);

  // Browser capability detection (MediaDevices, WebGL, SpeechRecognition, async WebXR immersive-vr)
  useEffect(() => {
    let cancelled = false;
    const detectCaps = async () => {
      let webgl = false;
      try {
        const canvas = document.createElement('canvas');
        webgl = Boolean(window.WebGLRenderingContext && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')));
      } catch { }

      let xrSupported: 'supported' | 'unsupported' = 'unsupported';
      try {
        const xr = (navigator as any).xr;
        if (xr && typeof xr.isSessionSupported === 'function') {
          const ok = await xr.isSessionSupported('immersive-vr');
          xrSupported = ok ? 'supported' : 'unsupported';
        }
      } catch {
        xrSupported = 'unsupported';
      }

      if (!cancelled) {
        setBrowserCaps({
          mediaDevices: Boolean(navigator.mediaDevices?.getUserMedia),
          webgl,
          speechRecognition: Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition),
          webxrApi: Boolean((navigator as any).xr),
          webxrImmersiveVR: xrSupported
        });
      }
    };
    detectCaps();
    return () => {
      cancelled = true;
    };
  }, []);

  // Track responsive viewport & rotation for Mobile VR / 3D landscape layout
  useEffect(() => {
    const syncViewport = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      setIsMobileViewport(w < 1024);
      setIsPortrait(h > w);
    };
    const handleFsChange = () => {
      if (document.fullscreenElement) {
        wasNativeFullscreenRef.current = true;
      } else {
        setIsFullscreenMobile(false);
        if (wasNativeFullscreenRef.current) {
          wasNativeFullscreenRef.current = false;
          setIsCardboardStereo(false);
          behaviorObserverRef.current?.setPausedForVR(false);
        }
      }
    };
    syncViewport();
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      document.removeEventListener('fullscreenchange', handleFsChange);
    };
  }, []);

  // Auto-probe camera and microphone permissions on initial mount (only during pre-check; stops probes on exit)
  useEffect(() => {
    let unmounted = false;
    const probeDevices = async () => {
      if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
        // Probe Mic + live RMS level meter
        try {
          const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
          if (!unmounted) {
            setMicPermissionStatus('granted');
            startMicProbe(micStream);
          } else {
            micStream.getTracks().forEach(t => t.stop());
          }
        } catch {
          if (!unmounted) setMicPermissionStatus('denied');
        }

        // Probe Camera + live MediaPipe pre-check stream
        try {
          const camStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }
          });
          if (!unmounted) {
            attachCameraTrackListeners(camStream);
            setActiveStream(camStream);
            setIsCameraOn(true);
            setCameraPermissionStatus('granted');
            if (videoRef.current) videoRef.current.srcObject = camStream;
            if (previewVideoRef.current) previewVideoRef.current.srcObject = camStream;
          } else {
            camStream.getTracks().forEach(t => t.stop());
          }
        } catch {
          if (!unmounted) {
            setIsCameraOn(false);
            setCameraPermissionStatus('denied');
          }
        }
      } else {
        if (!unmounted) {
          setMicPermissionStatus('denied');
          setCameraPermissionStatus('denied');
        }
      }
    };

    probeDevices();
    return () => {
      unmounted = true;
      stopMicProbe();
    };
  }, []);

  // Live pre-interview MediaPipe face visibility verification on preview video
  useEffect(() => {
    if (!showPreInterviewModal || monitoringMode !== 'monitored' || !isCameraOn || !activeStream) return;
    if (observerStatus.modelStatus === 'failed') {
      setPrecheckFaceStatus('model_failed');
      return;
    }
    const timer = window.setInterval(() => {
      const vid = previewVideoRef.current;
      const obs = behaviorObserverRef.current;
      if (!vid || !obs) return;
      const probe = obs.probeFrame(vid);
      if (!probe.ok) {
        if (obs.getStatus().modelStatus === 'failed') setPrecheckFaceStatus('model_failed');
        return;
      }
      if (probe.faceCount === 1) setPrecheckFaceStatus('visible');
      else if (probe.faceCount > 1) setPrecheckFaceStatus('multiple_faces');
      else setPrecheckFaceStatus('not_detected');
    }, 350);
    return () => window.clearInterval(timer);
  }, [showPreInterviewModal, monitoringMode, isCameraOn, activeStream, observerStatus.modelStatus]);

  // Start real interview monitoring ONLY after pre-interview modal closes and monitored mode is active
  useEffect(() => {
    if (showPreInterviewModal) return;
    stopMicProbe();
    if (monitoringMode === 'monitored' && isCameraOn && activeStream && observerStatus.modelStatus === 'ready') {
      const targetVideo = videoRef.current || previewVideoRef.current;
      if (targetVideo) {
        if (monitoringStartMsRef.current === null) {
          monitoringStartMsRef.current = Date.now();
          setBehaviorLogs(prev => {
            if (prev.some(l => l.marker === 'CAMERA_CONNECTED')) return prev;
            return [...prev, { timestamp: Date.now(), marker: 'CAMERA_CONNECTED', confidence: 1.0, details: 'Candidate camera stream and MediaPipe monitoring started' }];
          });
        }
        behaviorObserverRef.current?.startObserving(targetVideo);
      }
    }
  }, [showPreInterviewModal, monitoringMode, isCameraOn, activeStream, isVRActive, observerStatus.modelStatus]);

  const handleToggleSpeaking = () => {
    if (isSpeaking) {
      if (geminiLiveClient) geminiLiveClient.stopAudio();
      setIsSpeaking(false);
      setAvatarState('idle');
    } else {
      const activeQ = questions[currentQuestionIndex];
      if (activeQ) {
        const qText = activeQ.question_text || activeQ.question;
        speakText(qText);
      }
    }
  };

  const handleSelectQuestion = (idx: number) => {
    if (idx >= 0 && idx < questions.length) {
      setCurrentQuestionIndex(idx);
      const targetQ = questions[idx];
      const targetQText = targetQ.question_text || targetQ.question;
      speakText(targetQText);
    }
  };

  const handleEndInterview = () => {
    if (window.confirm("Do you want to conclude the interview and view your evaluation report?")) {
      handleGenerateEvaluationReport();
    }
  };

  const vrPresentationMode: 'desktop_3d' | 'mobile_landscape_3d' | 'cardboard_stereo' | 'webxr_immersive' = isWebXRImmersed
    ? 'webxr_immersive'
    : isCardboardStereo
      ? 'cardboard_stereo'
      : (isMobileViewport || isFullscreenMobile)
        ? 'mobile_landscape_3d'
        : 'desktop_3d';

  const requestDeviceMotionPermissions = async (): Promise<'granted' | 'denied' | 'not_required'> => {
    let status: 'granted' | 'denied' | 'not_required' = 'not_required';
    try {
      const DOE: any = typeof window !== 'undefined' ? (window as any).DeviceOrientationEvent : null;
      if (DOE && typeof DOE.requestPermission === 'function') {
        const res = await DOE.requestPermission();
        status = res === 'granted' ? 'granted' : 'denied';
      }
      const DME: any = typeof window !== 'undefined' ? (window as any).DeviceMotionEvent : null;
      if (DME && typeof DME.requestPermission === 'function') {
        await DME.requestPermission().catch(() => {});
      }
    } catch {
      status = 'denied';
    }
    return status;
  };

  const enterFullscreenMobile3D = async () => {
    setIsFullscreenMobile(true);
    try {
      if (vrRootRef.current && typeof vrRootRef.current.requestFullscreen === 'function') {
        await vrRootRef.current.requestFullscreen();
      }
    } catch { }
    try {
      const ori: any = screen.orientation;
      if (ori && typeof ori.lock === 'function') {
        await ori.lock('landscape');
      }
    } catch { }
  };

  const exitVRMode = async () => {
    const sceneEl = document.querySelector('a-scene') as any;
    const wasCardboard = isCardboardStereo;
    try {
      if (isWebXRImmersed && sceneEl && typeof sceneEl.exitVR === 'function') {
        await sceneEl.exitVR();
      }
    } catch { }
    try {
      if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
        await document.exitFullscreen();
      }
    } catch { }
    try {
      const ori: any = screen.orientation;
      if (ori && typeof ori.unlock === 'function') {
        ori.unlock();
      }
    } catch { }
    setIsWebXRImmersed(false);
    setIsCardboardStereo(false);
    setIsFullscreenMobile(false);
    behaviorObserverRef.current?.setPausedForVR(false);
    if (wasCardboard) {
      setBehaviorLogs(prev => [
        ...prev,
        { timestamp: Date.now(), marker: 'VR_IMMERSION_ENDED', confidence: 1.0, details: 'Exited smartphone stereoscopic headset session' }
      ]);
    }
  };

  const enterVRMode = async () => {
    const sceneEl = document.querySelector('a-scene') as any;
    const motionPerm = await requestDeviceMotionPermissions();
    if (motionPerm === 'denied') {
      setErrorMessage('Device orientation sensor permission was denied. Head tracking will use touch or Bluetooth controller instead.');
    }

    let supported = false;
    try {
      const xr = (navigator as any).xr;
      if (xr && typeof xr.isSessionSupported === 'function') {
        supported = await xr.isSessionSupported('immersive-vr');
      }
    } catch {
      supported = false;
    }

    setBrowserCaps(prev => ({ ...prev, webxrImmersiveVR: supported ? 'supported' : 'unsupported' }));

    if (supported && sceneEl && typeof sceneEl.enterVR === 'function') {
      try {
        await sceneEl.enterVR();
        playSpatialAudioPing(0.85, 880, 'sine');
        return;
      } catch (e) {
        console.warn("WebXR entry unavailable, starting Cardboard stereo mode:", e);
      }
    }

    // Smartphone Cardboard Stereoscopic VR Mode (genuine left/right StereoCamera split-screen + fullscreen landscape)
    await enterFullscreenMobile3D();
    vrHeadsetUsedRef.current = true;
    behaviorObserverRef.current?.setPausedForVR(true);
    setBehaviorLogs(prev => [
      ...prev,
      { timestamp: Date.now(), marker: 'VR_IMMERSION_STARTED', confidence: 1.0, details: 'Entered smartphone Cardboard stereoscopic headset session (front camera occluded)' }
    ]);
    setIsCardboardStereo(true);
    playSpatialAudioPing(0.85, 880, 'sine');
  };

  const [isGenerating, setIsGenerating] = useState(false);
  const [aiSpeech, setAiSpeech] = useState("Establishing secure audio connection with our interviewer avatar...");
  const pendingAiSpeech = useRef<string | null>(null);
  const [inputText, setInputText] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Unified chronological log of interview transcripts
  const [chatHistory, setChatHistory] = useState<{ role: string, text: string }[]>([]);

  // Web Audio ambient synthesizer states for realistic corporate room acoustic background
  const [isAmbientPlaying, setIsAmbientPlaying] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const synthNodesRef = useRef<any[]>([]);

  const toggleAmbientSound = () => {
    if (isAmbientPlaying) {
      synthNodesRef.current.forEach(node => {
        try { node.stop(); } catch (e) { }
      });
      synthNodesRef.current = [];
      setIsAmbientPlaying(false);
    } else {
      try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return;
        const ctx = new AudioContextClass();
        audioContextRef.current = ctx;

        // Base grounding hum (60Hz low-frequency power transformer frequency)
        const osc1 = ctx.createOscillator();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(60, ctx.currentTime);

        const osc2 = ctx.createOscillator();
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(120, ctx.currentTime);

        const lowpassFilter = ctx.createBiquadFilter();
        lowpassFilter.type = 'lowpass';
        lowpassFilter.frequency.setValueAtTime(80, ctx.currentTime);

        // Soft AC ventilation white-noise simulation (relaxing airflow effect)
        const bufferSize = ctx.sampleRate * 2;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        noise.loop = true;

        const bandpassFilter = ctx.createBiquadFilter();
        bandpassFilter.type = 'bandpass';
        bandpassFilter.frequency.setValueAtTime(450, ctx.currentTime);
        bandpassFilter.Q.setValueAtTime(1.0, ctx.currentTime);

        const gainOsc1 = ctx.createGain();
        gainOsc1.gain.setValueAtTime(0.04, ctx.currentTime);

        const gainOsc2 = ctx.createGain();
        gainOsc2.gain.setValueAtTime(0.015, ctx.currentTime);

        const gainNoise = ctx.createGain();
        gainNoise.gain.setValueAtTime(0.008, ctx.currentTime);

        const masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(0.7, ctx.currentTime);
        gainNodeRef.current = masterGain;

        osc1.connect(lowpassFilter);
        lowpassFilter.connect(gainOsc1);
        gainOsc1.connect(masterGain);

        osc2.connect(gainOsc2);
        gainOsc2.connect(masterGain);

        noise.connect(bandpassFilter);
        bandpassFilter.connect(gainNoise);
        gainNoise.connect(masterGain);

        masterGain.connect(ctx.destination);

        osc1.start();
        osc2.start();
        noise.start();

        synthNodesRef.current = [osc1, osc2, noise];
        setIsAmbientPlaying(true);
      } catch (err) {
        console.warn("Failed to initialize Web Audio Ambiance:", err instanceof Error ? err.message : String(err));
      }
    }
  };

  // Automated clean up of sound oscillators on unmount
  useEffect(() => {
    return () => {
      synthNodesRef.current.forEach(node => {
        try { node.stop(); } catch (e) { }
      });
      if (audioContextRef.current) {
        try { audioContextRef.current.close(); } catch (e) { }
      }
    };
  }, []);

  // Synchronized interviewer avatar states
  const [avatarState, setAvatarState] = useState<'listening' | 'thinking' | 'speaking' | 'idle' | 'concerned'>('idle');
  const [isTranscriptOpen, setIsTranscriptOpen] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [secondsWaiting, setSecondsWaiting] = useState(0);

  // Reset waiting timer whenever question index shifts, round index shifts, or speaking state changes
  useEffect(() => {
    setSecondsWaiting(0);
  }, [currentQuestionIndex, currentRoundIndex, isSpeaking]);

  // Increment waiting timer every second if the interviewer is NOT speaking, is not generating or loading questions, and a valid question is active
  useEffect(() => {
    if (isSpeaking || loadingQuestions || isGenerating || (questions.length > 0 && currentQuestionIndex >= questions.length)) {
      return;
    }

    const interval = setInterval(() => {
      setSecondsWaiting(prev => prev + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [isSpeaking, loadingQuestions, isGenerating, currentQuestionIndex]);

  useEffect(() => {
    if (loadingQuestions || isGenerating) {
      setAvatarState('thinking');
    } else if (isSpeaking) {
      setAvatarState('speaking');
    } else if (ROUNDS[currentRoundIndex]?.key === 'technical' && secondsWaiting >= 15) {
      setAvatarState('concerned');
    } else if (isMicOn) {
      setAvatarState('listening');
    } else {
      setAvatarState('idle');
    }
  }, [loadingQuestions, isGenerating, isSpeaking, isMicOn, secondsWaiting, currentRoundIndex]);

  // Evaluation Metrics States
  const [isGrading, setIsGrading] = useState(false);
  const [isEvaluatingAnswer, setIsEvaluatingAnswer] = useState(false);
  const [gradeResult, setGradeResult] = useState<any>(null);
  const [monitorReport, setMonitorReport] = useState<any>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Auto-scroll transcripts
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatHistory, isGenerating, isEvaluatingAnswer]);

  // General 45-min Countdown timer
  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const [pendingFollowUp, setPendingFollowUp] = useState<string | null>(null);
  const [askedFollowUp, setAskedFollowUp] = useState(false);

  // Keep a fresh reference to handleUserMessage for auto-submit from Gemini Live
  const handleUserMessageRef = useRef<((msg: string) => Promise<void>) | null>(null);

  const questionsRef = useRef(questions);
  useEffect(() => { questionsRef.current = questions; }, [questions]);

  const currentQuestionIndexRef = useRef(currentQuestionIndex);
  useEffect(() => { currentQuestionIndexRef.current = currentQuestionIndex; }, [currentQuestionIndex]);

  const latestInputTextRef = useRef(inputText);
  useEffect(() => { latestInputTextRef.current = inputText; }, [inputText]);

  const voiceAutoSubmitTimerRef = useRef<any>(null);
  const candidateRecognitionRef = useRef<any>(null);
  const candidateRecognitionActiveRef = useRef(false);
  const isSubmittingAnswerRef = useRef(false);

  useEffect(() => {
    isSubmittingAnswerRef.current = false;
  }, [currentQuestionIndex]);

  useEffect(() => {
    let client: GeminiLiveClient | null = null;
    const initGemini = async () => {
      try {
        const token = await getAuthToken();

        const res = await fetch('/api/interview/live-token', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
          }
        });

        if (res.ok) {
          const data = await res.json();
          if (data.token) {
            client = new GeminiLiveClient({
              token: data.token,
              model: data.model,
              endpoint: data.endpoint,
              voiceName: "Charon"
            });
            await client.connect();
            client.onConnectionStateChange = (state) => {
              if (state === 'disconnected') {
                setErrorMessage('Interviewer audio is unavailable. The active question remains visible; reconnect or use the text controls to continue.');
              }
            };
            client.onSpeakingChange = (speaking) => {
              setIsSpeaking(speaking);
              setAvatarState(speaking ? 'speaking' : 'idle');
              if (speaking && pendingAiSpeech.current) {
                setAiSpeech(pendingAiSpeech.current);
                pendingAiSpeech.current = null;
              }
            };
            setGeminiLiveClient(client);
            console.log("[GeminiLive] Connected with ephemeral token!");
          }
        }
      } catch (e) {
        console.warn("[GeminiLive] Ephemeral token init deferred:", e);
      }
    };
    initGemini();
    return () => {
      client?.cleanup();
    };
  }, []);
  // Synchronize ref for continuous speech recognition lifecycle
  useEffect(() => {
    isMicOnRef.current = isMicOn;
  }, [isMicOn]);

  const isSpeakingRef = useRef(false);
  useEffect(() => {
    isSpeakingRef.current = isSpeaking;
  }, [isSpeaking]);

  const toggleListen = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!isMicOn && !SpeechRecognition) {
      setErrorMessage('Speech recognition is not supported in this browser. Type your answer instead.');
      return;
    }
    setIsMicOn(prev => !prev);
  };

  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition || candidateRecognitionRef.current) return;

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-IN';

    recognition.onstart = () => {
      candidateRecognitionActiveRef.current = true;
      setIsListeningSTT(true);
      setErrorMessage('');
    };

    recognition.onresult = (event: any) => {
      let interim = '';
      let finalText = '';
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const transcript = event.results[index][0]?.transcript?.trim();
        if (!transcript) continue;
        if (event.results[index].isFinal) finalText += `${finalText ? ' ' : ''}${transcript}`;
        else interim += `${interim ? ' ' : ''}${transcript}`;
      }

      setLiveInterimTranscript(interim);
      if (!finalText || isSpeakingRef.current) return;

      const activeQuestion = questionsRef.current[currentQuestionIndexRef.current];
      const questionText = activeQuestion?.question_text || activeQuestion?.question || '';
      if (isQuestionEcho(finalText, questionText)) return;

      setLiveFinalTranscript((previous) => (previous ? `${previous.trim()} ` : '') + finalText);
      setInputText((previous) => {
        const updated = (previous ? `${previous.trim()} ` : '') + finalText;
        latestInputTextRef.current = updated;
        return updated;
      });
      setSecondsWaiting(0);

      if (voiceAutoSubmitTimerRef.current) clearTimeout(voiceAutoSubmitTimerRef.current);
      voiceAutoSubmitTimerRef.current = setTimeout(() => {
        const answer = latestInputTextRef.current.trim();
        if (!isSpeakingRef.current && answer.length >= 25 && handleUserMessageRef.current) {
          handleUserMessageRef.current(answer);
        }
      }, 2800);
    };

    recognition.onerror = (event: any) => {
      candidateRecognitionActiveRef.current = false;
      if (event.error === 'aborted') return;
      setIsListeningSTT(false);
      setIsMicOn(false);
      const message = event.error === 'not-allowed' || event.error === 'service-not-allowed'
        ? 'Microphone permission was denied. Type your answer or enable microphone access and try again.'
        : event.error === 'no-speech'
          ? 'No speech was detected. Try again or type your answer.'
          : 'Speech recognition failed. Type your answer and continue.';
      setErrorMessage(message);
    };

    recognition.onend = () => {
      candidateRecognitionActiveRef.current = false;
      setIsListeningSTT(false);
      if (isMicOnRef.current && !isSpeakingRef.current) {
        window.setTimeout(() => {
          if (isMicOnRef.current && !isSpeakingRef.current && !candidateRecognitionActiveRef.current) {
            try { recognition.start(); } catch (_) { }
          }
        }, 250);
      }
    };

    candidateRecognitionRef.current = recognition;
    return () => {
      recognition.onend = null;
      try { recognition.abort(); } catch (_) { }
      candidateRecognitionRef.current = null;
    };
  }, []);

  useEffect(() => {
    const recognition = candidateRecognitionRef.current;
    if (!recognition) return;
    if (isMicOn && !isSpeaking) {
      try {
        if (!candidateRecognitionActiveRef.current) recognition.start();
      } catch (_) { }
    } else {
      try { recognition.stop(); } catch (_) { }
      setIsListeningSTT(false);
    }
  }, [isMicOn, isSpeaking]);

  // Persist session progress to server and local cache (scoped strictly to activeSetId)
  const persistSessionProgress = async (
    qId: string,
    qOrder: number,
    updatedAnswers: Record<string, string>,
    isCompleted: boolean = false
  ) => {
    const currentSetId = activeSetId;
    const currentSessId = sessionId || `SES_${Date.now()}`;

    const currentMonitoredMs = monitoredDurationAccumRef.current +
      (monitoringStartMsRef.current !== null ? Math.max(0, Date.now() - monitoringStartMsRef.current) : 0);

    const payload = {
      session_id: currentSessId,
      question_set_id: currentSetId,
      company: targetCompany,
      role: targetRole,
      interview_mode: isVRActive ? 'vr' : 'normal',
      current_question_id: qId,
      current_question_order: qOrder,
      answers: updatedAnswers,
      code_answers: codeAnswers,
      code_execution_results: codeExecutionResults,
      behavior_logs: behaviorLogs,
      proctoring_telemetry: {
        monitoringMode,
        monitoringStatus: monitoringMode === 'disabled'
          ? 'disabled'
          : vrHeadsetUsedRef.current
            ? 'partial'
            : (cameraPermissionStatus === 'granted' && observerStatus.modelStatus === 'ready')
              ? 'active'
              : 'unavailable',
        monitoredDurationMs: currentMonitoredMs,
        cameraPermission: cameraPermissionStatus,
        micPermission: micPermissionStatus,
        screenSharePermission: screenSharePermissionStatus,
        screenShareActive: isScreenSharing,
        mediapipeStatus: observerStatus.modelStatus,
        mediapipeDelegate: observerStatus.delegate,
        inferenceErrorCount: observerStatus.inferenceErrorCount,
        vrHeadsetOcclusion: vrHeadsetUsedRef.current
      },
      is_completed: isCompleted
    };

    const storedToken = typeof window !== 'undefined' && currentSetId ? localStorage.getItem(`interview_session_token_${currentSetId}`) : null;
    const finalPayload = {
      ...payload,
      session_token: storedToken || undefined
    };

    if (typeof window !== 'undefined' && currentSetId) {
      localStorage.setItem(`interview_session_${currentSetId}`, JSON.stringify(finalPayload));
    }

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (storedToken) {
        headers['x-session-token'] = storedToken;
      }
      const token = await getAuthToken();
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const saveRes = await fetch('/api/interview/session/save', {
        method: 'POST',
        headers,
        body: JSON.stringify(finalPayload)
      });
      if (saveRes.ok) {
        const savedData = await saveRes.json();
        if (savedData?.session_token && typeof window !== 'undefined' && currentSetId) {
          localStorage.setItem(`interview_session_token_${currentSetId}`, savedData.session_token);
        }
      }
    } catch (e) {
      console.warn("[Interview] Failed to persist session progress to server:", e);
    }
  };

  // Load the single canonical InterviewQuestionSet consumed identically by Normal and VR modes
  const loadCanonicalQuestions = async () => {
    if (!targetCompany && !targetRole && !activeSetId) {
      setInterviewState('NO_CONTEXT');
      return;
    }

    setInterviewState('LOADING');
    setLoadingQuestions(true);
    setErrorMessage('');
    setInputText("");

    try {
      let targetSetId = activeSetId;
      const authToken = await getAuthToken();

      // If no setId was passed from Home, request a canonical question set for the selected company/role
      if (!targetSetId) {
        console.log(`[Interview] No activeSetId, requesting canonical question set for ${targetRole} at ${targetCompany}...`);
        const effectiveUid = (typeof window !== 'undefined' ? localStorage.getItem("guest_uid") : null) || undefined;

        const genRes = await fetch('/api/interview/generate-canonical-set', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(authToken ? { 'Authorization': `Bearer ${authToken}` } : {})
          },
          body: JSON.stringify({
            company: targetCompany,
            role: targetRole,
            jobDescription: targetJobDescription,
            candidateSkills: candidateSkills,
            parsedResume: parsedResume,
            user_id: effectiveUid
          })
        });

        if (!genRes.ok) {
          throw new Error(`Failed to generate canonical questions (HTTP ${genRes.status})`);
        }

        const genData = await genRes.json();
        targetSetId = genData.set_id;
        setActiveSetId(targetSetId);
      }

      if (targetSetId) {
        const setRes = await fetch(`/api/interview/question-set/${targetSetId}`);
        if (!setRes.ok) {
          throw new Error("HTTP error " + setRes.status + " retrieving canonical question set");
        }

        const canonicalSet = await setRes.json();
        const loadedQuestions = (canonicalSet.questions || []).map((q: any) => ({
          ...q,
          question: q.question_text || q.question, // Alias for backward compatibility
          id: q.order_index || q.question_id
        }));

        if (loadedQuestions.length === 0) {
          throw new Error("Canonical question set is empty");
        }

        setQuestions(loadedQuestions);
        console.log(`[Interview] Loaded ${loadedQuestions.length} canonical questions from set ${targetSetId}`);

        // Scoped browser persistence to survive reloads cleanly
        persistActiveInterviewContext({
          jobId: targetJobId,
          company: targetCompany || canonicalSet.company || '',
          role: targetRole || canonicalSet.role || '',
          jobDescription: targetJobDescription,
          candidateSkills,
          setId: targetSetId,
          isVR: isVRActive,
          resumeReference: parsedResume
        });

        // Restore existing interview session or initialize a new one (strictly scoped to targetSetId)
        let existingSession: any = null;
        const storedToken = typeof window !== 'undefined' ? localStorage.getItem(`interview_session_token_${targetSetId}`) : null;
        try {
          const reqHeaders: Record<string, string> = {};
          if (storedToken) {
            reqHeaders['x-session-token'] = storedToken;
          }
          if (authToken) {
            reqHeaders['Authorization'] = `Bearer ${authToken}`;
          }
          const sessRes = await fetch(`/api/interview/session/by-set/${targetSetId}`, {
            headers: reqHeaders
          });
          if (sessRes.ok) {
            existingSession = await sessRes.json();
          }
        } catch (e) {
          console.warn("[Interview] Remote session lookup failed, checking local cache", e);
        }

        if (!existingSession && typeof window !== 'undefined') {
          const cached = localStorage.getItem(`interview_session_${targetSetId}`);
          if (cached) {
            try {
              const parsed = JSON.parse(cached);
              // Protect against stale cross-job session restoration: ensure set matches
              if (parsed.question_set_id === targetSetId) {
                existingSession = parsed;
              }
            } catch (e) { }
          }
        }

        if (existingSession && existingSession.question_set_id === targetSetId && existingSession.is_completed && !queryReportId && !queryResumeCompleted) {
          // Prior attempt on this question set is already completed: start a fresh attempt from Q1 with a unique sessionId
          // while preserving the completed session and its assessment report intact on the server.
          console.log("[Interview] Prior session completed; starting fresh attempt from Q001:", existingSession.session_id || existingSession.id);
          existingSession = null;
          setAnswers({});
          setCodeAnswers({});
          setCodeExecutionResults({});
          setBehaviorLogs([]);
          setChatHistory([]);
          setGradeResult(null);
          setActiveReportId(null);
          setShowPreInterviewModal(true);
          if (typeof window !== 'undefined') {
            localStorage.removeItem(`interview_session_${targetSetId}`);
            localStorage.removeItem(`interview_session_token_${targetSetId}`);
          }
        }

        if (existingSession && existingSession.question_set_id === targetSetId) {
          console.log("[Interview] Restoring verified session:", existingSession.session_id || existingSession.id);
          const restoredSessId = existingSession.session_id || existingSession.id;
          setSessionId(restoredSessId);
          const restoredAnswers = existingSession.answers || {};
          const restoredCodeAnswers = existingSession.code_answers || {};
          const restoredCodeExec = existingSession.code_execution_results || {};
          setAnswers(restoredAnswers);
          setCodeAnswers(restoredCodeAnswers);
          setCodeExecutionResults(restoredCodeExec);
          if (Array.isArray(existingSession.behavior_logs) && existingSession.behavior_logs.length > 0) {
            setBehaviorLogs(existingSession.behavior_logs);
          }
          if (existingSession.proctoring_telemetry?.monitoringMode === 'disabled') {
            setMonitoringMode('disabled');
          }
          if (typeof existingSession.proctoring_telemetry?.monitoredDurationMs === 'number') {
            monitoredDurationAccumRef.current = existingSession.proctoring_telemetry.monitoredDurationMs;
          }
          if (Object.keys(restoredAnswers).length > 0 || Object.keys(restoredCodeAnswers).length > 0) {
            setShowPreInterviewModal(false);
            // Rebuild chatHistory from restored answers so final report assessment always has full transcript context
            const rebuiltHistory: Array<{ role: string; text: string; question_id?: string }> = [];
            for (const qItem of loadedQuestions) {
              const qKey = qItem.question_id;
              const qPrompt = qItem.question_text || qItem.question;
              if (restoredAnswers[qKey] || restoredCodeAnswers[qKey]) {
                rebuiltHistory.push({
                  role: 'ai',
                  text: `[${qItem.round_name || qItem.round || 'Interview'} - ${qKey}] ${qPrompt}`,
                  question_id: qKey
                });
                rebuiltHistory.push({
                  role: 'user',
                  text: restoredAnswers[qKey] || `[Code Submission]\n${restoredCodeAnswers[qKey]}`,
                  question_id: qKey
                });
              }
            }
            if (rebuiltHistory.length > 0) {
              setChatHistory(rebuiltHistory);
            }
          }

          let restoredIndex = 0;
          if (existingSession.current_question_order && existingSession.current_question_order > 0) {
            restoredIndex = Math.min(loadedQuestions.length, existingSession.current_question_order - 1);
          } else if (existingSession.current_question_id) {
            const foundIdx = loadedQuestions.findIndex((q: any) => q.question_id === existingSession.current_question_id);
            if (foundIdx !== -1) restoredIndex = foundIdx;
          }

            if (existingSession.is_completed) {
              restoredIndex = loadedQuestions.length;
            }

            setCurrentQuestionIndex(restoredIndex);

            if (restoredIndex >= loadedQuestions.length) {
              const completeText = `[Interview Completed] All ${loadedQuestions.length} questions completed. Click 'Report' to view your evaluation.`;
              setAiSpeech(completeText);
              setChatHistory(prev => [
                ...prev,
                { role: 'ai', text: completeText }
              ]);
            } else if (loadedQuestions[restoredIndex]) {
              const currentQ = loadedQuestions[restoredIndex];
              const qKey = currentQ.question_id || `Q${String(restoredIndex + 1).padStart(3, '0')}`;
              const qText = currentQ.question_text || currentQ.question;
              setAiSpeech(qText);
              if (Object.keys(restoredAnswers).length > 0 || Object.keys(restoredCodeAnswers).length > 0) {
                setChatHistory(prev => {
                  const lastEntry = prev[prev.length - 1];
                  if (lastEntry && lastEntry.question_id === qKey && lastEntry.role === 'ai') {
                    return prev;
                  }
                  return [
                    ...prev,
                    { role: 'ai', text: `[${currentQ.round_name || currentQ.round || 'Interview'} - ${qKey}] ${qText}`, question_id: qKey }
                  ];
                });
              }
            }
        } else {
          // Initialize fresh interview session scoped to this question set
          const newSessionId = `SES_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
          setSessionId(newSessionId);
          setCurrentQuestionIndex(0);

          const firstQ = loadedQuestions[0];
          const initialQText = firstQ ? (firstQ.question_text || firstQ.question) : "";
          if (initialQText) {
            setAiSpeech(initialQText);
          }

          const newSessionPayload = {
            session_id: newSessionId,
            question_set_id: targetSetId,
            company: targetCompany,
            role: targetRole,
            interview_mode: isVRActive ? 'vr' : 'normal',
            current_question_id: firstQ?.question_id || 'Q001',
            current_question_order: 1,
            answers: {},
            code_answers: {},
            code_execution_results: {},
            behavior_logs: [],
            proctoring_telemetry: {},
            is_completed: false
          };

          try {
            const reqHeaders: Record<string, string> = { 'Content-Type': 'application/json' };
            if (authToken) {
              reqHeaders['Authorization'] = `Bearer ${authToken}`;
            }

            const initSaveRes = await fetch('/api/interview/session/save', {
              method: 'POST',
              headers: reqHeaders,
              body: JSON.stringify(newSessionPayload)
            });
            if (initSaveRes.ok) {
              const savedData = await initSaveRes.json();
              if (savedData?.session_token && typeof window !== 'undefined') {
                localStorage.setItem(`interview_session_token_${targetSetId}`, savedData.session_token);
              }
            }
          } catch (e) {
            console.warn("[Interview] Failed to persist initial session to server:", e);
          }

          if (typeof window !== 'undefined') {
            localStorage.setItem(`interview_session_${targetSetId}`, JSON.stringify(newSessionPayload));
          }
        }

        setInterviewState('READY');
      }
    } catch (err: any) {
      console.warn("[Interview] Could not load canonical question set:", err);
      setErrorMessage(err?.message || "Failed to load the canonical interview question set. Check your interview context and try again.");
      setInterviewState('ERROR');
    } finally {
      setLoadingQuestions(false);
    }
  };

  // Hydrate persisted Final Assessment Report when page reloads with ?reportId=
  useEffect(() => {
    if (!queryReportId) return;
    let cancelled = false;
    const hydrateReport = async () => {
      try {
        const token = await getAuthToken();
        const storedToken = typeof window !== 'undefined' && activeSetId
          ? localStorage.getItem(`interview_session_token_${activeSetId}`)
          : null;
        const headers: Record<string, string> = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;
        if (storedToken) headers['x-session-token'] = storedToken;

        const res = await fetch(`/api/interview/report/${encodeURIComponent(queryReportId)}`, { headers });
        if (res.ok && !cancelled) {
          const rpt = await res.json();
          if (rpt && typeof rpt.overall_score === 'number') {
            setGradeResult(rpt);
            setShowPreInterviewModal(false);
            setInterviewState('READY');
          }
        }
      } catch (err) {
        console.warn("[Interview] Report reload hydration warning:", err);
      }
    };
    hydrateReport();
    return () => {
      cancelled = true;
    };
  }, [queryReportId, activeSetId]);

  // Run initial fetch for canonical questions
  useEffect(() => {
    loadCanonicalQuestions();
  }, [activeSetId]);

  // Entrance Sequence Orchestration Timers
  const startEntranceSequence = () => {
    if (entranceState !== 'unstarted') return;

    // Play a realistic steel elevator bell chime from left hallway foyer!
    playElevatorChime();

    // Play warm airflow ventilation click sound hum
    if (!isAmbientPlaying) {
      toggleAmbientSound();
    }

    setEntranceState('door-opening');
    setDoorRotationY(-95); // open wide on left corner hinge

    // Step 2: Candidates walk into the doorway frame
    setTimeout(() => {
      setEntranceState('walking');
      setCameraRigPos({ x: -3.8, y: 0, z: 2.5 });

      // Play a spatial audio sweep cue
      playSpatialAudioPing(0.0, 523.25, 'sine');

      // Avatar welcomes Candidate using intelligent mode memory
      const introGreetingStr = `Welcome to the ${targetCompany} executive VR boardroom. ${recapMessage} Please come on in, pull up a chair, and make yourself comfortable.`;
      speakText(introGreetingStr);
    }, 2000);

    // Step 3: Candidate advances gracefully to the executive desk candidate seat
    setTimeout(() => {
      setCameraRigPos({ x: 0, y: 0, z: 1.45 });
    }, 4500);

    // Step 4: Settle camera seating, start the interactive rounds of questions
    setTimeout(() => {
      setEntranceState('seated');
    }, 7500);
  };

  // Trigger first round question once fully seated
  useEffect(() => {
    if (
      entranceState === 'seated' &&
      questions.length > 0 &&
      currentQuestionIndex === 0 &&
      !hasAnnouncedInitialQuestionRef.current
    ) {
      const firstQ = questions[0];
      const qText = firstQ.question_text || firstQ.question;
      const qId = firstQ.question_id || 'Q001';
      if (!geminiLiveClient?.isConnected()) return;
      hasAnnouncedInitialQuestionRef.current = true;
      speakText(qText);
      setChatHistory(prev => [
        ...prev,
        { role: 'ai', text: `[${firstQ.round_name || firstQ.category || 'Interview'} - ${qId}] ${qText}` }
      ]);
    }
  }, [entranceState, questions, currentQuestionIndex, geminiLiveClient]);

  // Vocalize exact stored canonical question text verbatim using Gemini Live (Charon male voice) with Web Speech API male fallback
  const speakText = (text: string) => {
    if (!text) return;
    pendingAiSpeech.current = text;
    setIsSpeaking(true);
    setAvatarState('speaking');

    if (geminiLiveClient && geminiLiveClient.isConnected()) {
      if (geminiLiveClient.speakQuestion(text)) {
        return;
      }
    }

    // High-fidelity fallback: Web Speech API with executive male voice
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        const voices = window.speechSynthesis.getVoices();
        const maleVoice = voices.find(v =>
          v.lang.startsWith('en') &&
          (v.name.toLowerCase().includes('david') ||
            v.name.toLowerCase().includes('male') ||
            v.name.toLowerCase().includes('george') ||
            v.name.toLowerCase().includes('james') ||
            v.name.toLowerCase().includes('guy') ||
            v.name.toLowerCase().includes('mark'))
        ) || voices.find(v => v.lang.startsWith('en'));
        if (maleVoice) utterance.voice = maleVoice;
        utterance.pitch = 0.92; // Authoritative executive male tone
        utterance.rate = 1.0;
        utterance.onstart = () => {
          setIsSpeaking(true);
          setAvatarState('speaking');
          setAiSpeech(text);
          pendingAiSpeech.current = null;
        };
        utterance.onend = () => {
          setIsSpeaking(false);
          setAvatarState('idle');
        };
        utterance.onerror = () => {
          setIsSpeaking(false);
          setAvatarState('idle');
        };
        window.speechSynthesis.speak(utterance);
        return;
      } catch (synthErr) {
        console.warn("[Interview] Speech synthesis fallback failed:", synthErr);
      }
    }

    // Text-only fallback if neither audio engine is available
    setIsSpeaking(false);
    setAvatarState('idle');
    setAiSpeech(text);
    pendingAiSpeech.current = null;
  };

  // Record candidate answer against exact canonical question_id and advance
  useEffect(() => {
    handleUserMessageRef.current = handleUserMessage;
  });

  const handleUserMessage = async (message: string) => {
    const trimmedMessage = message.trim();
    if (!trimmedMessage || loadingQuestions || isEvaluatingAnswer || isSubmittingAnswerRef.current) return;

    // Clear auto-submit timer if pending
    if (voiceAutoSubmitTimerRef.current) {
      clearTimeout(voiceAutoSubmitTimerRef.current);
      voiceAutoSubmitTimerRef.current = null;
    }

    // Safeguard: Discard if the message is an echo of the active question
    const activeQ = questions[currentQuestionIndex];
    const qText = activeQ?.question_text || activeQ?.question || '';
    if (isQuestionEcho(trimmedMessage, qText)) {
      console.log("[Interview] Discarded question echo in handleUserMessage:", trimmedMessage);
      return;
    }
    isSubmittingAnswerRef.current = true;

    // Clear the input text so it doesn't double-submit
    setInputText('');
    setLiveFinalTranscript('');
    setLiveInterimTranscript('');

    // Immediately stop avatar speaking and audio playback
    if (geminiLiveClient) {
      geminiLiveClient.stopAudio();
    }
    setIsSpeaking(false);
    setAvatarState('idle');

    // Save active reply keyed directly by exact canonical question ID
    const qId = activeQ?.question_id || `Q${String(currentQuestionIndex + 1).padStart(3, '0')}`;
    const updatedAnswers = { ...answers, [qId]: trimmedMessage };
    setAnswers(updatedAnswers);
    // Immediately persist answer to local storage and server for instant crash resilience
    persistSessionProgress(qId, currentQuestionIndex + 1, updatedAnswers, false);

    // Append answer log to transcript with exact question_id
    setChatHistory(prev => [
      ...prev,
      { role: 'user', text: trimmedMessage, question_id: qId }
    ]);
    setInputText("");
    setLiveFinalTranscript("");
    setLiveInterimTranscript("");

    // Calculate real-time spoken/typed word rate (no fabricated biometrics)
    const wordCount = trimmedMessage.split(/\s+/).filter(Boolean).length;
    const computedSpeed = wordCount > 0 ? Math.min(210, Math.max(60, Math.round(wordCount * 4))) : 0;
    const hasFillers = /\b(um|uh|like)\b/i.test(trimmedMessage);

    setMetrics(prev => ({
      ...prev,
      speakingSpeed: computedSpeed,
      fillerCount: prev.fillerCount + (hasFillers ? 1 : 0)
    }));

    setIsEvaluatingAnswer(true);
    try {
      const token = await getAuthToken();

      const exactQText = activeQ?.question_text || activeQ?.question || "";
      const response = await fetch('/api/interview/answer/score', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          company: targetCompany,
          role: targetRole,
          round: activeQ?.round_name || ROUNDS[currentRoundIndex]?.label || "Technical Round",
          question: exactQText,
          answer: trimmedMessage
        })
      });
      if (!response.ok) throw new Error(`Answer evaluation failed (HTTP ${response.status})`);
      const data = await response.json();
      if (data?.score !== undefined) {
        updateMentorAdvice(`SCORE: ${data.score}/${data.max_score} (${data.verdict}). ${data.ideal_answer_in_one_line || ""}`);
      }
    } catch (e) {
      updateMentorAdvice('Your answer was saved. Live evaluation is temporarily unavailable, so the interview will continue.');
    }

    persistSessionProgress(qId, currentQuestionIndex + 1, updatedAnswers, false);
    advanceToNextQuestion(updatedAnswers);
  };

  const advanceToNextQuestion = (updatedAnswers: Record<string, string>) => {
    setIsEvaluatingAnswer(false);
    setPendingFollowUp(null);
    setAskedFollowUp(false);

    const nextIdx = currentQuestionIndex + 1;
    if (nextIdx < questions.length) {
      // Step to next canonical question in order
      setCurrentQuestionIndex(nextIdx);

      const nextQ = questions[nextIdx];
      const nextQId = nextQ.question_id || `Q${String(nextIdx + 1).padStart(3, '0')}`;
      const nextQText = nextQ.question_text || nextQ.question;

      // AI speaks the EXACT stored question text - NO prefix, NO alteration
      speakText(nextQText);

      setChatHistory(prev => [
        ...prev,
        { role: 'ai', text: `[${nextQ.round_name || nextQ.category || 'Interview'} - ${nextQId}] ${nextQText}`, question_id: nextQId }
      ]);

      // Persist session progress
      persistSessionProgress(nextQId, nextIdx + 1, updatedAnswers, false);
    } else {
      // Fully completed all questions in the canonical question set
      const totalQ = questions.length;
      setCurrentQuestionIndex(totalQ);

      const finalNotice = `Excellent work! You have completed all ${totalQ} canonical interview questions. Click 'Assess & View Report' to view your comprehensive evaluation!`;
      speakText(finalNotice);

      setChatHistory(prev => [
        ...prev,
        { role: 'ai', text: `[Interview Completed] Candidate completed all ${totalQ} questions in the canonical set.` }
      ]);

      const lastQId = questions[totalQ - 1]?.question_id || 'COMPLETED';
      persistSessionProgress(lastQId, totalQ, updatedAnswers, true);
    }
  };

  // Trigger manual round change override or progression
  const handleProceedToNextRound = () => {
    if (currentRoundIndex < 5) {
      const nextIdx = currentRoundIndex + 1;
      setCurrentRoundIndex(nextIdx);
    }
  };


  // Aggregate saved answers, code submissions, and transcripts and evaluate using final assessment API
  const handleGenerateEvaluationReport = async () => {
    // 1. Gather all saved answers from component state + localStorage session backup
    let effectiveAnswers: Record<string, string> = { ...answers };
    let effectiveCodeAnswers: Record<string, string> = { ...codeAnswers };
    let effectiveCodeExec: Record<string, any> = { ...codeExecutionResults };

    if (typeof window !== 'undefined' && activeSetId) {
      try {
        const cachedRaw = localStorage.getItem(`interview_session_${activeSetId}`);
        if (cachedRaw) {
          const cachedSess = JSON.parse(cachedRaw);
          if (cachedSess?.answers && typeof cachedSess.answers === 'object') {
            effectiveAnswers = { ...cachedSess.answers, ...effectiveAnswers };
          }
          if (cachedSess?.code_answers && typeof cachedSess.code_answers === 'object') {
            effectiveCodeAnswers = { ...cachedSess.code_answers, ...effectiveCodeAnswers };
          }
          if (cachedSess?.code_execution_results && typeof cachedSess.code_execution_results === 'object') {
            effectiveCodeExec = { ...cachedSess.code_execution_results, ...effectiveCodeExec };
          }
        }
      } catch (_) { }
    }

    // Build complete transcript if chatHistory is empty (e.g. after page reload)
    let effectiveTranscript = [...chatHistory];
    if (effectiveTranscript.length === 0 && questions.length > 0) {
      for (const qItem of questions) {
        const qKey = qItem.question_id;
        const ansText = effectiveAnswers[qKey];
        const cText = effectiveCodeAnswers[qKey];
        if (ansText || cText) {
          effectiveTranscript.push({
            role: 'ai',
            text: `[${qItem.round || 'Interview'} - ${qKey}] ${qItem.question_text || qItem.question}`,
            question_id: qKey
          } as any);
          effectiveTranscript.push({
            role: 'user',
            text: ansText || `[Code Submission]\n${cText}`,
            question_id: qKey
          } as any);
        }
      }
    }

    const hasAnyResponse =
      Object.keys(effectiveAnswers).length > 0 ||
      Object.keys(effectiveCodeAnswers).some(k => (effectiveCodeAnswers[k] || '').replace(/\/\/\s*Write your code here\.*/gi, '').trim().length > 0) ||
      effectiveTranscript.length > 0 ||
      (questions.length > 0 && currentQuestionIndex >= questions.length);

    if (!hasAnyResponse) {
      setAssessmentError("No recorded answers were found for this session. Please answer at least one interview question before generating the final report.");
      return;
    }

    if (isGradingRef.current || isGrading) return;
    isGradingRef.current = true;
    setIsGrading(true);
    setAssessmentError(null);
    setSaveSuccess(false);

    // Deterministic reportId scoped to sessionId/activeSetId to prevent duplicate reports on retry
    const stableSessionId = sessionId || (activeSetId ? `SES_${activeSetId}` : `SES_${Date.now()}`);
    const deterministicReportId =
      activeReportId ||
      `RPT_${(targetCompany || 'COMP').replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase()}_${stableSessionId.replace(/[^a-zA-Z0-9_]/g, '')}`;
    setActiveReportId(deterministicReportId);

    const uid = localStorage.getItem("guest_uid") || "guest-user-123";
    const storedSessionToken =
      typeof window !== 'undefined' && activeSetId
        ? localStorage.getItem(`interview_session_token_${activeSetId}`) || undefined
        : undefined;

    try {
      // Preserve session answers durably before attempting grading
      await persistSessionProgress(
        questions[currentQuestionIndex]?.question_id || 'Q001',
        currentQuestionIndex,
        effectiveAnswers,
        true
      ).catch(() => { });

      const token = await getAuthToken();

      const reqHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
      };
      if (storedSessionToken) {
        reqHeaders['x-session-token'] = storedSessionToken;
      }

      const finalMonitoredDurationMs =
        monitoringMode === 'disabled'
          ? 0
          : monitoredDurationAccumRef.current +
          (monitoringStartMsRef.current !== null ? Math.max(0, Date.now() - monitoringStartMsRef.current) : 0);

      const unavailableReason =
        monitoringMode === 'disabled'
          ? 'Unmonitored Practice Mode selected by candidate.'
          : cameraPermissionStatus !== 'granted'
            ? 'Camera permission denied or camera unavailable.'
            : observerStatus.modelStatus === 'failed'
              ? (observerStatus.initError || 'MediaPipe FaceLandmarker model failed to initialize.')
              : undefined;

      const res = await fetch('/api/interview/grade', {
        method: 'POST',
        headers: reqHeaders,
        body: JSON.stringify({
          reportId: deterministicReportId,
          sessionId: stableSessionId,
          session_token: storedSessionToken,
          user_id: uid,
          questionSetId: activeSetId,
          setId: activeSetId,
          transcript: effectiveTranscript,
          role: targetRole,
          company: targetCompany,
          candidateSkills: candidateSkills,
          parsedResume: parsedResume,
          answers: effectiveAnswers,
          codeAnswers: effectiveCodeAnswers,
          codeExecutionResults: effectiveCodeExec,
          behaviorLogs: behaviorLogs,
          proctoringTelemetry: {
            monitoringMode,
            monitoringStatus:
              monitoringMode === 'disabled'
                ? 'disabled'
                : vrHeadsetUsedRef.current
                  ? 'partial'
                  : (cameraPermissionStatus === 'granted' && observerStatus.modelStatus === 'ready')
                    ? 'active'
                    : 'unavailable',
            monitoredDurationMs: finalMonitoredDurationMs,
            cameraPermission: cameraPermissionStatus,
            micPermission: micPermissionStatus,
            screenSharePermission: screenSharePermissionStatus,
            screenShareActive: isScreenSharing,
            mediapipeStatus: observerStatus.modelStatus,
            mediapipeDelegate: observerStatus.delegate,
            inferenceErrorCount: observerStatus.inferenceErrorCount,
            vrHeadsetOcclusion: vrHeadsetUsedRef.current,
            unavailableReason
          },
          interviewMode: isVRActive ? 'vr' : 'normal'
        })
      });

      if (!res.ok) {
        let errDetail = `Assessment failed (HTTP ${res.status})`;
        try {
          const errJson = await res.json();
          if (errJson?.error) errDetail = errJson.error;
        } catch (_) { }
        throw new Error(errDetail);
      }

      const reportCard = await res.json();
      if (!reportCard || typeof reportCard.overall_score !== 'number') {
        throw new Error("Received an incomplete evaluation report from the server.");
      }

      setGradeResult(reportCard);
      releaseAllMonitoringResources();

      // Update URL search params with reportId=deterministicReportId so the Final Report view has a clean permalink
      if (typeof window !== 'undefined' && window.history?.replaceState) {
        const url = new URL(window.location.href);
        url.searchParams.set('reportId', reportCard.id || deterministicReportId);
        window.history.replaceState({}, '', url.toString());
      }

      // Fetch structured VR room monitor display performance report
      try {
        const monitorRes = await fetch('/api/interview/monitor-report', {
          method: 'POST',
          headers: reqHeaders,
          body: JSON.stringify({
            candidate: localStorage.getItem("userName") || parsedResume?.profile?.name || "Candidate",
            company: targetCompany,
            role: targetRole,
            reportId: reportCard.id || deterministicReportId,
            sessionId: stableSessionId,
            scores: reportCard.scores
          })
        });
        if (monitorRes.ok) {
          const monitorCard = await monitorRes.json();
          setMonitorReport(monitorCard);
        }
      } catch (e) {
        console.warn("Failed to retrieve VR monitor report screen data:", e);
      }

      const payload = {
        id: reportCard.id || deterministicReportId,
        reportId: reportCard.id || deterministicReportId,
        sessionId: stableSessionId,
        questionSetId: activeSetId,
        userId: uid,
        role: targetRole,
        company: targetCompany,
        createdAt: Date.now(),
        score: reportCard.overall_score ?? 0,
        feedback: reportCard.hiring_summary || reportCard.naya_personal_message || "Comprehensive rubric evaluation completed.",
        strengths: reportCard.top_3_strengths || reportCard.strongest_skills || [],
        weaknesses: reportCard.top_3_weak_areas || reportCard.critical_skill_gaps || [],
        transcript: effectiveTranscript,
        hiring_decision: reportCard.hiring_decision,
        percentile_estimate: reportCard.percentile_estimate
      };

      // Deduplicated persistence in localStorage (replace existing entry with same reportId or sessionId)
      try {
        const cached = localStorage.getItem(`interviews_${uid}`);
        const currentList = cached ? JSON.parse(cached) : [];
        const filteredList = Array.isArray(currentList)
          ? currentList.filter((item: any) => item?.id !== payload.id && item?.sessionId !== stableSessionId)
          : [];
        localStorage.setItem(`interviews_${uid}`, JSON.stringify([payload, ...filteredList]));
        localStorage.setItem("latest_grade_score", String(payload.score));
        setSaveSuccess(true);
      } catch (storageErr) {
        console.warn("Local interview report cache write warning:", storageErr);
      }
    } catch (e: any) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error("[Interview] Final Report generation failed:", msg);
      setAssessmentError(msg || "Unable to complete final assessment. Your answers are safely saved — click Retry Assessment below.");
    } finally {
      isGradingRef.current = false;
      setIsGrading(false);
    }
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const escapeAframeText = (str: string) => {
    if (!str) return "";
    return str.replace(/"/g, '\\"').replace(/\n/g, '\\n');
  };

  // Quick helper to read expected points in A-Frame multiline
  const getExpectedPointsString = (activeQ: any) => {
    if (!activeQ) return "Read details on HUD telemetry.";
    if (activeQ.what_we_look_for) return activeQ.what_we_look_for;
    if (activeQ.expected_points && Array.isArray(activeQ.expected_points)) return activeQ.expected_points.map((p: string, i: number) => `* ${p}`).join('\\n');
    return "Read details on HUD telemetry.";
  };

  const getDaylightTheme = () => {
    switch (daylightMode) {
      case 'morning':
        return {
          sky: "#fde047",
          sunColor: "#fef3c7",
          sunIntensity: 1.15,
          sunPosition: "-5 2.5 1",
          roomLightColor: "#fffbeb"
        };
      case 'sunset':
        return {
          sky: "#fdba74",
          sunColor: "#f97316",
          sunIntensity: 0.9,
          sunPosition: "7 2.2 -0.5",
          roomLightColor: "#fffbeb"
        };
      case 'night':
        return {
          sky: "#020617",
          sunColor: "#a855f7",
          sunIntensity: 0.35,
          sunPosition: "3 1.5 -3",
          roomLightColor: "#1e1b4b"
        };
      case 'noon':
      default:
        return {
          sky: currentMode.theme.skyColor || "#bfdbfe",
          sunColor: currentMode.theme.lightColor || "#fffbeb",
          sunIntensity: currentMode.theme.lightIntensity || 1.3,
          sunPosition: "6 4 2",
          roomLightColor: "#f8fafc"
        };
    }
  };
  const daylight = getDaylightTheme();

  const isTechnicalRound = ROUNDS[currentRoundIndex]?.key === 'technical';
  const secondaryInterviewer = selectedInterviewer.id === 'james' ? INTERVIEWERS[0] : INTERVIEWERS[2];

  // Lifecycle State 1: NO_CONTEXT (Safe return to jobs; no silent redirects or defaults)
  if (interviewState === 'NO_CONTEXT') {
    return (
      <div className="min-h-screen w-full bg-[#09090b] text-white flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full bg-zinc-900/90 border border-zinc-800 rounded-3xl p-8 shadow-2xl backdrop-blur-xl text-center space-y-6">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
            <AlertCircle className="w-8 h-8 text-amber-400" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-bold text-zinc-100">No Active Interview Selected</h2>
            <p className="text-sm text-zinc-400 leading-relaxed">
              No interview context was found for this session. Please select a specific role from Live Jobs or your tailored dashboard to launch your interview.
            </p>
          </div>
          <button
            onClick={() => navigate('/?tab=live-jobs')}
            className="w-full py-3.5 px-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-zinc-950 font-bold text-sm tracking-wide transition-all shadow-lg shadow-cyan-500/20 flex items-center justify-center gap-2 cursor-pointer"
          >
            Browse Live Jobs
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // Lifecycle State 2: LOADING (Preparing environment for selected job)
  if (interviewState === 'LOADING') {
    return (
      <div className="min-h-screen w-full bg-[#09090b] text-white flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full bg-zinc-900/90 border border-zinc-800 rounded-3xl p-8 shadow-2xl backdrop-blur-xl text-center space-y-6">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center">
            <Loader2 className="w-8 h-8 text-cyan-400 animate-spin" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-bold text-zinc-100">Preparing Interview Environment</h2>
            <p className="text-sm text-zinc-400">
              Loading questions for <span className="text-cyan-400 font-semibold">{targetRole || "Role"}</span> at <span className="text-purple-400 font-semibold">{targetCompany || "Company"}</span>...
            </p>
            {activeSetId && (
              <p className="text-xs font-mono text-zinc-500 pt-1">Set ID: {activeSetId}</p>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Lifecycle State 3: ERROR (Clear retry and fallback recovery options)
  if (interviewState === 'ERROR') {
    return (
      <div className="min-h-screen w-full bg-[#09090b] text-white flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full bg-zinc-900/90 border border-red-500/30 rounded-3xl p-8 shadow-2xl backdrop-blur-xl text-center space-y-6">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center">
            <AlertCircle className="w-8 h-8 text-red-400" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-bold text-zinc-100">Unable to Load Interview</h2>
            <p className="text-sm text-zinc-400">
              {errorMessage || "We encountered an issue preparing the interview questions for this role."}
            </p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => loadCanonicalQuestions()}
              className="flex-1 py-3 px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-semibold text-xs transition-all cursor-pointer"
            >
              Retry Generation
            </button>
            <button
              onClick={() => navigate('/?tab=live-jobs')}
              className="flex-1 py-3 px-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-zinc-950 font-bold text-xs transition-all cursor-pointer"
            >
              Back to Jobs
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Lifecycle State 4: READY (Render Normal or WebXR VR Room)
  return (
    <div
      ref={vrRootRef}
      className={isVRActive ? "relative vr-safe-viewport bg-transparent text-white overflow-hidden select-none" : "relative w-full min-h-screen bg-transparent text-white overflow-x-hidden select-none"}
    >
      <div id="vr-ui-overlay" className="absolute inset-0 pointer-events-none z-40">
        {errorMessage && interviewState === 'READY' && (
          <div className="fixed top-24 sm:top-20 left-1/2 -translate-x-1/2 max-w-[92vw] sm:max-w-xl px-3.5 py-2 rounded-lg bg-amber-950/95 border border-amber-700/70 text-amber-100 text-[11px] sm:text-xs text-center shadow-lg pointer-events-auto flex items-center gap-2 z-50">
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={() => setErrorMessage('')}
              className="text-amber-300 hover:text-white font-bold px-1.5 py-0.5 rounded cursor-pointer"
            >
              ×
            </button>
          </div>
        )}

        {/* Mobile Portrait Orientation Notice (Hidden once inside stereo headset immersion) */}
        {isVRActive && !isHeadsetImmersed && isMobileViewport && isPortrait && !showPreInterviewModal && !gradeResult && (
          <div className="pointer-events-auto fixed top-14 inset-x-3 z-40 bg-zinc-950/90 border border-cyan-500/50 rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-[11px] text-cyan-100 shadow-xl backdrop-blur-md">
            <span className="font-medium leading-tight">
              Landscape view recommended for 3D VR room. Rotate phone or enter VR headset.
            </span>
            {!isFullscreenMobile && (
              <button
                type="button"
                onClick={enterVRMode}
                className="shrink-0 px-2.5 py-1 rounded-lg bg-cyan-500 text-zinc-950 font-bold text-[10px] uppercase cursor-pointer"
              >
                Enter Headset
              </button>
            )}
          </div>
        )}

        {entranceState === 'unstarted' && (
          <div className="absolute inset-0 bg-[#09090b]/98 z-50 flex items-center justify-center p-6 text-white overflow-hidden pointer-events-auto">
            {/* Background patterns */}
            <div className="absolute -top-40 -right-40 w-96 h-96 rounded-full bg-cyan-500/10 blur-[120px]" />
            <div className="absolute -bottom-40 -left-40 w-96 h-96 rounded-full bg-blue-500/10 blur-[120px]" />

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="w-full max-w-lg p-8 bg-zinc-900/85 border border-zinc-800 rounded-3xl backdrop-blur-xl shadow-2xl relative space-y-6 text-center"
            >
              <div className="w-16 h-16 bg-cyan-950/50 border border-cyan-800/60 rounded-2xl flex items-center justify-center text-cyan-400 mx-auto animate-pulse">
                <Sparkles className="w-8 h-8" />
              </div>

              <div className="space-y-2">
                <span className="text-[10px] uppercase tracking-widest font-black text-cyan-500 font-mono">Simulators Room 301</span>
                <h3 className="text-2xl font-black text-zinc-100 uppercase tracking-tight">Executive Boardroom Suite</h3>
                <p className="text-xs text-zinc-400 leading-relaxed max-w-sm mx-auto">
                  You are about to undergo a professional interview simulation for <span className="text-zinc-200 font-bold">{targetRole}</span> at <span className="text-zinc-200 font-bold">{targetCompany}</span>.
                </p>
              </div>

              <div className="p-4 bg-zinc-950/70 border border-zinc-900 rounded-2xl text-left space-y-2.5">
                <h4 className="text-[10px] text-zinc-300 font-bold uppercase tracking-wider font-mono">Interactive Setup Parameters:</h4>
                <div className="grid grid-cols-2 gap-3 text-[11px]">
                  <div className="p-2 border border-zinc-800 bg-zinc-900/30 rounded-lg">
                    <span className="text-zinc-400 block text-[9px] uppercase font-mono font-bold leading-none">Rounds:</span>
                    <span className="text-zinc-200 font-medium font-sans mt-0.5 block">6 Chronological</span>
                  </div>
                  <div className="p-2 border border-zinc-800 bg-zinc-900/30 rounded-lg">
                    <span className="text-zinc-400 block text-[9px] uppercase font-mono font-bold leading-none">Voice Engine:</span>
                    <span className="text-zinc-200 font-medium font-sans mt-0.5 block">Gemini Live</span>
                  </div>
                  <div className="p-2 border border-zinc-800 bg-zinc-900/30 rounded-lg col-span-2">
                    <span className="text-zinc-400 block text-[9px] uppercase font-mono font-bold leading-none">Primary Skills Match:</span>
                    <span className="text-cyan-400/90 font-bold font-mono mt-0.5 block truncate">{candidateSkills}</span>
                  </div>
                </div>
              </div>

            <button
              onClick={startEntranceSequence}
              className="w-full py-4 bg-cyan-500 hover:bg-cyan-600 text-zinc-950 rounded-2xl font-bold uppercase text-xs tracking-wider cursor-pointer shadow-lg shadow-cyan-500/10 hover:scale-[1.01] active:scale-[0.99] transition-all duration-200 block text-center"
            >
              Enter Boardroom & Begin Walk-In
            </button>
          </motion.div>
        </div>
      )}
      
      {/* Restored Original Minimal VR HUD BAR (Hidden cleanly during active Cardboard/WebXR headset immersion) */}
      {isVRActive && !isHeadsetImmersed && (
        <div className="absolute top-0 inset-x-0 px-2.5 sm:px-5 pt-[max(0.5rem,env(safe-area-inset-top))] pb-1 flex flex-nowrap justify-between items-center gap-1.5 z-20 pointer-events-none">
          
          {/* Left Side: Exit + Standard View + Role + Question ID */}
          <div className="flex gap-1.5 items-center flex-nowrap min-w-0">
            <button
              type="button"
              onClick={() => {
                releaseAllMonitoringResources();
                if (geminiLiveClient) geminiLiveClient.stopAudio();
                navigate('/');
              }}
              className="pointer-events-auto px-2 sm:px-2.5 py-1.5 rounded-lg bg-red-950/80 border border-red-800/80 text-red-200 hover:bg-red-500 hover:text-zinc-950 shadow-md transition-all flex items-center gap-1 font-bold text-[9px] uppercase cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3 h-3" />
              Exit
            </button>
            <button
              type="button"
              onClick={() => {
                exitVRMode();
                setIsVRActive(false);
                const safeIdx = Math.min(currentQuestionIndex, Math.max(0, questions.length - 1));
                persistSessionProgress(
                  questions[safeIdx]?.question_id || 'Q001',
                  safeIdx + 1,
                  answers,
                  questions.length > 0 && currentQuestionIndex >= questions.length
                );
              }}
              className="pointer-events-auto px-2 py-1.5 rounded-lg bg-zinc-900/90 border border-zinc-700 text-zinc-200 hover:border-cyan-400 hover:text-cyan-300 font-mono text-[9px] font-bold uppercase cursor-pointer shrink-0 whitespace-nowrap"
              title="Switch to Normal UI without losing answers or questions"
            >
              Standard View
            </button>
            <span className="px-2.5 py-1.5 rounded-lg bg-zinc-900/85 border border-zinc-800/80 backdrop-blur-md text-zinc-300 font-mono text-[9px] font-bold uppercase tracking-wider shadow-xs hidden lg:inline-block truncate max-w-[220px]">
              {targetCompany} • {targetRole}
            </span>
            <span className="px-2 py-1.5 rounded-lg bg-zinc-900/85 border border-zinc-800/80 backdrop-blur-md text-cyan-400 font-mono text-[9px] font-bold shadow-xs shrink-0">
              {questions[currentQuestionIndex]?.question_id || (questions.length > 0 && currentQuestionIndex >= questions.length ? 'DONE' : `Q${currentQuestionIndex + 1}`)}
            </span>
            {questions[currentQuestionIndex] && (
              <span className={`px-2 py-1.5 rounded-lg border backdrop-blur-md font-mono text-[9px] font-bold shadow-xs hidden xl:inline-block shrink-0 ${
                questions[currentQuestionIndex].category === 'REPORTED'
                  ? 'bg-emerald-950/70 border-emerald-500/60 text-emerald-300'
                  : questions[currentQuestionIndex].category === 'RESUME_BASED'
                  ? 'bg-purple-950/70 border-purple-500/60 text-purple-300'
                  : questions[currentQuestionIndex].category === 'OFFICIAL_DERIVED'
                  ? 'bg-blue-950/70 border-blue-500/60 text-blue-300'
                  : questions[currentQuestionIndex].category === 'ESCO_DERIVED'
                  ? 'bg-teal-950/70 border-teal-500/60 text-teal-300'
                  : questions[currentQuestionIndex].category === 'QUESTION_BANK'
                  ? 'bg-indigo-950/70 border-indigo-500/60 text-indigo-300'
                  : 'bg-amber-950/70 border-amber-500/60 text-amber-300'
              }`}>
                {questions[currentQuestionIndex].category === 'REPORTED'
                  ? `REPORTED (${questions[currentQuestionIndex].source?.platform || 'COMMUNITY'})`
                  : questions[currentQuestionIndex].category === 'RESUME_BASED'
                  ? 'VERIFIED RESUME CLAIM'
                  : questions[currentQuestionIndex].category === 'OFFICIAL_DERIVED'
                  ? 'OFFICIAL PREP GUIDE'
                  : questions[currentQuestionIndex].category === 'ESCO_DERIVED'
                  ? 'ESCO DATASET'
                  : questions[currentQuestionIndex].category === 'QUESTION_BANK'
                  ? 'CURATED QUESTION BANK'
                  : 'AI PREDICTED (JD & ROLE)'}
              </span>
            )}
            {questions[currentQuestionIndex] && (
              <button
                type="button"
                onClick={() => setShowVREvidenceModal(true)}
                className="pointer-events-auto px-2 py-1.5 rounded-lg bg-zinc-900/90 border border-cyan-500/60 text-cyan-400 hover:bg-cyan-500 hover:text-zinc-950 transition-all font-mono text-[9px] font-bold shadow-xs cursor-pointer flex items-center gap-1 shrink-0"
                title="View Verified Question Evidence & Sources"
              >
                <BookOpen className="w-3 h-3" />
                <span className="hidden md:inline">Evidence</span>
              </button>
            )}
          </div>

          {/* Right Side: Timer + Single Enter VR Headset Button + Mic + Report */}
          <div className="flex gap-1.5 flex-nowrap items-center shrink-0">
            <div className="px-2 py-1.5 rounded-lg bg-zinc-900/85 border border-zinc-800/80 shadow-xs backdrop-blur-md flex items-center gap-1 text-zinc-200 pointer-events-auto">
              <Clock className="w-3 h-3 text-cyan-400" />
              <span className="font-mono text-[9px] sm:text-[10px] font-bold leading-none">{formatTime(timeLeft)}</span>
            </div>

            <button
              type="button"
              data-testid="enter-vr-button"
              onClick={enterVRMode}
              className="pointer-events-auto px-2 sm:px-2.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-zinc-950 font-black uppercase text-[9px] tracking-wider shadow-sm flex items-center gap-1 cursor-pointer whitespace-nowrap"
              title={browserCaps.webxrImmersiveVR === 'supported' ? 'Enter WebXR Stereoscopic VR' : 'Enter Smartphone Stereoscopic VR Headset'}
            >
              <Maximize2 className="w-3 h-3" />
              Enter VR Headset
            </button>

            <button
              type="button"
              onClick={toggleListen}
              className={`pointer-events-auto px-2 sm:px-2.5 py-1.5 rounded-lg border backdrop-blur-md flex items-center gap-1 text-[9px] uppercase font-bold tracking-wider transition-all shadow-xs cursor-pointer ${
                isMicOn 
                  ? 'bg-cyan-950/80 border-cyan-500 text-cyan-400 font-extrabold' 
                  : 'bg-zinc-900/85 border-zinc-800 text-zinc-400'
              }`}
            >
              {isMicOn ? <Mic className="w-3 h-3 text-cyan-400" /> : <MicOff className="w-3 h-3 text-zinc-400" />}
              <span className="hidden sm:inline">{isMicOn ? 'MIC ON' : 'MUTED'}</span>
            </button>

            <button
              type="button"
              onClick={handleGenerateEvaluationReport}
              className="pointer-events-auto px-2 sm:px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black uppercase text-[9px] tracking-wider transition-all flex items-center gap-1 cursor-pointer shadow-sm"
            >
              <ClipboardCheck className="w-3 h-3" />
              <span className="hidden sm:inline">Report</span>
            </button>
          </div>
        </div>
      )}

      {/* Minimal Cardboard Stereoscopic Headset Optical Dividers & Faint Exit Bar (Active only inside Smartphone Stereo Mode) */}
      {isVRActive && isCardboardStereo && !isWebXRImmersed && (
        <div
          id="vr-cardboard-stereo-overlay"
          data-testid="cardboard-stereo-overlay"
          className="fixed inset-0 z-30 pointer-events-none select-none"
        >
          {stereoRuntimeStatus.active && (
            <>
              {/* Left-Eye & Right-Eye Cardboard Optical Framing Aperture */}
              <div className="absolute inset-y-0 left-0 w-1/2 pointer-events-none flex items-center justify-center">
                <div className="w-[94%] h-[92%] rounded-[48px] border border-white/10 shadow-[inset_0_0_48px_rgba(0,0,0,0.68)]" />
              </div>
              <div className="absolute inset-y-0 right-0 w-1/2 pointer-events-none flex items-center justify-center">
                <div className="w-[94%] h-[92%] rounded-[48px] border border-white/10 shadow-[inset_0_0_48px_rgba(0,0,0,0.68)]" />
              </div>
              {/* Optical Center Septum */}
              <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[2px] bg-black/95 pointer-events-none" />
            </>
          )}

          {/* Faint Minimal Center-Top Headset Controls (Never covers faces or center view) */}
          <div className="absolute top-2 left-1/2 -translate-x-1/2 pointer-events-auto flex items-center gap-1.5 px-2 py-1 rounded-full bg-zinc-950/65 border border-white/15 backdrop-blur-md opacity-75 hover:opacity-100 transition-opacity">
            <button
              type="button"
              data-testid="exit-headset-button"
              onClick={exitVRMode}
              className="px-2.5 py-0.5 rounded-full bg-rose-900/80 hover:bg-rose-700 text-rose-100 font-mono text-[9px] font-bold uppercase flex items-center gap-1 cursor-pointer"
            >
              <Minimize2 className="w-2.5 h-2.5" />
              Exit Headset
            </button>
            {stereoRuntimeStatus.active ? (
              <button
                type="button"
                data-testid="toggle-lens-distortion-button"
                onClick={() => setLensDistortionEnabled(v => !v)}
                className={`px-2 py-0.5 rounded-full font-mono text-[9px] font-bold uppercase cursor-pointer ${
                  lensDistortionEnabled ? 'bg-cyan-500/80 text-zinc-950' : 'bg-zinc-800/80 text-zinc-300'
                }`}
                title="Toggle Cardboard Barrel Lens Distortion Correction"
              >
                Lens {lensDistortionEnabled ? 'ON' : 'OFF'}
              </button>
            ) : (
              <span className="text-[8px] font-mono text-amber-300 px-1.5">
                {stereoRuntimeStatus.reason ? 'Stereo WebGL Unavailable (2D/Fullscreen Active)' : 'Stereo Check...'}
              </span>
            )}
            {connectedGamepadName && (
              <span className="text-[8px] font-mono text-emerald-300 px-1 hidden sm:inline">
                Pad Connected
              </span>
            )}
          </div>
        </div>
      )}

      {/* VR Hidden Video Track + Non-Immersed Bottom Response Bar */}
      {isVRActive && (
        <>
          {isCameraOn && (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              aria-hidden="true"
              className="fixed -left-[9999px] top-0 w-px h-px opacity-0 pointer-events-none"
            />
          )}

          {!isHeadsetImmersed && showVrCodeModal && questions[currentQuestionIndex]?.requires_coding && (
            <div className="fixed inset-x-3 bottom-16 sm:bottom-24 md:left-1/2 md:-translate-x-1/2 md:w-[680px] z-30 bg-zinc-950/95 border border-cyan-500/40 rounded-2xl shadow-2xl p-3 backdrop-blur-xl vr-code-modal-panel flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs text-cyan-300 font-mono font-bold">
                <span>VR Code &amp; SQL Ground ({questions[currentQuestionIndex]?.coding_language || 'python'})</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setShowVrCodeModal(false);
                      exitVRMode();
                      setIsVRActive(false);
                      const safeIdx = Math.min(currentQuestionIndex, Math.max(0, questions.length - 1));
                      persistSessionProgress(
                        questions[safeIdx]?.question_id || 'Q001',
                        safeIdx + 1,
                        answers,
                        questions.length > 0 && currentQuestionIndex >= questions.length
                      );
                    }}
                    className="px-2 py-0.5 rounded bg-indigo-900/80 hover:bg-indigo-700 text-indigo-100 text-[10px] cursor-pointer flex items-center gap-1"
                  >
                    <Code className="w-3 h-3" />
                    Full Coding View
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowVrCodeModal(false)}
                    className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[10px] cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
              <textarea
                aria-label="VR Source Code Editor"
                value={codeAnswers[questions[currentQuestionIndex]?.question_id] || '// Write your code here...'}
                onChange={(e) => {
                  const qId = questions[currentQuestionIndex]?.question_id;
                  if (qId) setCodeAnswers(prev => ({ ...prev, [qId]: e.target.value }));
                }}
                rows={6}
                spellCheck={false}
                className="w-full flex-1 bg-[#1e1e1e] text-zinc-100 font-mono text-xs p-3 rounded-xl border border-zinc-800 outline-none focus:border-cyan-500 resize-none"
              />
              <div className="flex justify-end gap-2 mt-2">
                <button
                  type="button"
                  onClick={() => {
                    const qId = questions[currentQuestionIndex]?.question_id;
                    const rawCode = (qId && codeAnswers[qId]) ? codeAnswers[qId].replace(/\/\/\s*Write your code here\.*/gi, '').trim() : '';
                    if (rawCode) {
                      setShowVrCodeModal(false);
                      handleUserMessage(`[Code Submission]\n${rawCode}`);
                    }
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-zinc-950 font-bold text-xs cursor-pointer"
                >
                  Submit Code &amp; Next
                </button>
              </div>
            </div>
          )}

          {!isHeadsetImmersed && (
            <div className="absolute bottom-[max(0.5rem,env(safe-area-inset-bottom))] inset-x-0 flex flex-col items-center gap-1.5 z-20 px-2 sm:px-4 pointer-events-none">
              {Array.isArray(questions[currentQuestionIndex]?.aptitude_options) && questions[currentQuestionIndex].aptitude_options.length > 0 && (
                <div className="w-full max-w-xl grid grid-cols-2 gap-1.5 pointer-events-auto">
                  {questions[currentQuestionIndex].aptitude_options.map((opt: string, optIdx: number) => {
                    const letter = ['A', 'B', 'C', 'D'][optIdx] || String(optIdx + 1);
                    const val = `Option ${letter}: ${opt}`;
                    const isSel = inputText === val;
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() => {
                          setInputText(val);
                          setLiveFinalTranscript(val);
                        }}
                        className={`text-left px-2.5 py-1.5 rounded-lg border text-[11px] backdrop-blur-md transition-all cursor-pointer truncate ${isSel
                          ? 'bg-cyan-500/30 border-cyan-400 text-cyan-100 font-bold'
                          : 'bg-zinc-950/85 border-zinc-700/80 text-zinc-300 hover:border-cyan-500/60'
                          }`}
                      >
                        <span className="font-mono font-bold text-cyan-400 mr-1.5">{letter}.</span>
                        {opt}
                      </button>
                    );
                  })}
                </div>
              )}

              {chatHistory.length > 0 && (
                <div className="bg-zinc-950/85 border border-zinc-800/80 backdrop-blur-md rounded-full py-1 px-4 shadow-lg text-center max-w-xl pointer-events-auto">
                  <p className="text-[11px] text-zinc-300 truncate">
                    <span className={chatHistory[chatHistory.length - 1].role === 'user' ? "text-cyan-400 font-bold" : "text-amber-400 font-bold"}>
                      {chatHistory[chatHistory.length - 1].role === 'user' ? 'You: ' : 'Mr. Vinodh: '}
                    </span>
                    {chatHistory[chatHistory.length - 1].text}
                  </p>
                </div>
              )}

              {/* Desktop / Mobile 3D Answer Input Bar */}
              <div className="w-full max-w-xl bg-zinc-950/90 border border-zinc-800/90 backdrop-blur-md rounded-2xl p-2 shadow-2xl flex items-center gap-2 pointer-events-auto">
                {assessmentError && (
                  <div className="text-[10px] text-rose-300 bg-rose-950/70 border border-rose-700/70 px-2.5 py-1 rounded-lg max-w-[180px] truncate" title={assessmentError}>
                    {assessmentError}
                  </div>
                )}
                {questions[currentQuestionIndex]?.requires_coding && (
                  <button
                    type="button"
                    onClick={() => setShowVrCodeModal(v => !v)}
                    className="px-2.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-cyan-300 font-mono text-[11px] font-bold cursor-pointer whitespace-nowrap"
                  >
                    Code
                  </button>
                )}
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && inputText.trim() && !loadingQuestions && !isEvaluatingAnswer) {
                      handleUserMessage(inputText.trim());
                    }
                  }}
                  placeholder="Type your answer or speak using the microphone..."
                  className="flex-1 bg-zinc-900/90 border border-zinc-700/80 rounded-xl px-3.5 py-2 text-xs text-zinc-100 placeholder-zinc-500 outline-none focus:border-cyan-500 transition-colors"
                />
                <button
                  onClick={() => {
                    const qId = questions[currentQuestionIndex]?.question_id;
                    const rawCode = (qId && codeAnswers[qId]) ? codeAnswers[qId].replace(/\/\/\s*Write your code here\.*/gi, '').trim() : '';
                    const payloadText = inputText.trim() || (rawCode ? `[Code Submission]\n${rawCode}` : '');
                    if (payloadText) {
                      handleUserMessage(payloadText);
                    }
                  }}
                  disabled={(!inputText.trim() && !((questions[currentQuestionIndex]?.question_id && codeAnswers[questions[currentQuestionIndex]?.question_id]) ? codeAnswers[questions[currentQuestionIndex]?.question_id].replace(/\/\/\s*Write your code here\.*/gi, '').trim().length > 0 : false)) || loadingQuestions || isEvaluatingAnswer}
                  className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-zinc-950 font-bold text-xs uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap shadow-xs"
                >
                  Submit & Next
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* 2D Interactive Sidebar - Live Rounds Tracker (Hidden per request) */}
      <div className="hidden">

              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="pointer-events-auto bg-zinc-900/95 border border-zinc-800 p-4 rounded-2xl shadow-xl space-y-3.5 backdrop-blur-md"
              >
                <div>
                  <h4 className="text-[10px] uppercase font-bold tracking-widest text-cyan-400 font-mono">Sim Sequence HUD</h4>
                  <h3 className="text-sm font-black text-zinc-100">6 Specialized Assessment Rounds</h3>
                </div>

                <div className="space-y-1.5">
                  {ROUNDS.map((r, i) => {
                    const isActive = currentRoundIndex === i;
                    const isCompleted = currentRoundIndex > i;
                    return (
                      <div
                        key={r.key}
                        className={`p-2.5 rounded-xl border transition-all text-left flex items-center gap-2.5 ${isActive
                          ? 'bg-cyan-950/40 border-cyan-800 text-cyan-200'
                          : isCompleted
                            ? 'bg-zinc-950/50 border-emerald-950 text-zinc-355'
                            : 'bg-zinc-950/30 border-zinc-800 text-zinc-400'
                          }`}
                      >
                        <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${isActive
                          ? 'bg-cyan-500 text-zinc-950'
                          : isCompleted
                            ? 'bg-emerald-500 text-white'
                            : 'bg-zinc-800 text-zinc-300'
                          }`}>
                          {isCompleted ? <Check className="w-3.5 h-3.5" /> : i + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[11px] font-bold truncate leading-none">{r.label}</p>
                          <p className="text-[9px] text-zinc-400 truncate mt-0.5">{r.desc}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="p-2 bg-zinc-950 border border-zinc-800 rounded-lg text-center font-mono">
                  <span className="text-[9px] text-zinc-400 font-medium font-bold">Rounds Complete: {currentRoundIndex} of 6 stages</span>
                </div>
              </motion.div>
            </div>



            {/* 2D Immersive Control Center (Bottom-Left) */}
            <div className="absolute bottom-6 left-6 z-10 flex flex-col gap-3.5 pointer-events-auto">

            </div>

            {/* Full screen AI Grading overlay spinner */}
            <AnimatePresence>
              {isGrading && (
                <div className="fixed inset-0 z-50 bg-[#09090b]/95 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center pointer-events-auto">
                  <div className="space-y-6">
                    <div className="relative">
                      <div className="w-16 h-16 rounded-full border border-dashed border-cyan-400 animate-spin [animation-duration:8s] mx-auto" />
                      <Award className="w-7 h-7 text-cyan-400 absolute inset-0 m-auto animate-pulse" />
                    </div>

                    <div>
                      <h3 className="text-lg font-black text-zinc-100">AI Placement Evaluation Studio</h3>
                      <p className="text-xs text-zinc-400 max-w-sm mx-auto mt-1.5">Parsing 48-question simulation logs, scoring answers against industry standards, and creating structural referral reports...</p>
                    </div>
                  </div>
                </div>
              )}
            </AnimatePresence>

            {/* ── Pre-Interview Instructions & System Diagnostics Modal ────────── */}
            <AnimatePresence>
              {showPreInterviewModal && (
                <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4 bg-zinc-950/80 backdrop-blur-md pointer-events-auto">
                  <motion.div
                    initial={{ scale: 0.95, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.95, opacity: 0 }}
                    className="relative w-full max-w-2xl bg-white border border-gray-200/90 rounded-3xl p-6 md:p-8 shadow-2xl text-left space-y-6 max-h-[92vh] overflow-y-auto"
                  >
                    {/* Header */}
                    <div className="flex items-center justify-between pb-4 border-b border-gray-100">
                      <div>
                        <span className="px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 border border-blue-200/80 text-[11px] font-bold uppercase tracking-wider">
                          Placement Interview Briefing
                        </span>
                        <h2 className="text-xl md:text-2xl font-black text-gray-900 tracking-tight mt-1.5">
                          {targetCompany} — {targetRole}
                        </h2>
                        <p className="text-xs text-gray-500 mt-0.5">
                          Review the ground rules and verify your camera & microphone before beginning.
                        </p>
                      </div>
                    </div>

                    {/* Interview Rules Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <div className="p-3.5 rounded-2xl bg-blue-50/50 border border-blue-100 space-y-1">
                        <div className="flex items-center gap-2 text-xs font-bold text-blue-900">
                          <ClipboardCheck className="w-4 h-4 text-blue-600" />
                          <span>10 Canonical Questions</span>
                        </div>
                        <p className="text-[11px] text-blue-800/80 leading-relaxed">
                          Tailored round allocations spanning Technical, Coding / DSA, Architecture, Project Deep Dive, and HR competencies.
                        </p>
                      </div>

                      <div className="p-3.5 rounded-2xl bg-purple-50/50 border border-purple-100 space-y-1">
                        <div className="flex items-center gap-2 text-xs font-bold text-purple-900">
                          <CheckCircle className="w-4 h-4 text-purple-600" />
                          <span>Mandatory Responses</span>
                        </div>
                        <p className="text-[11px] text-purple-800/80 leading-relaxed">
                          Skipping or early exit controls are disabled. Each response is preserved and scored for your placement referral scorecard.
                        </p>
                      </div>

                      <div className="p-3.5 rounded-2xl bg-emerald-50/50 border border-emerald-100 space-y-1">
                        <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                          <Mic className="w-4 h-4 text-emerald-600" />
                          <span>Voice & Typing Support</span>
                        </div>
                        <p className="text-[11px] text-emerald-800/80 leading-relaxed">
                          Speak naturally via your microphone or use the response bar to type code and architectural explanations.
                        </p>
                      </div>

                      <div className="p-3.5 rounded-2xl bg-amber-50/50 border border-amber-100 space-y-1">
                        <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                          <Sparkles className="w-4 h-4 text-amber-600" />
                          <span>AI Evaluation Engine</span>
                        </div>
                        <p className="text-[11px] text-amber-800/80 leading-relaxed">
                          Identical canonical questions, source evidence, and criteria shared across Direct and VR 3D room modes.
                        </p>
                      </div>
                    </div>

                    {/* Device Permissions, Live Audio RMS, MediaPipe Readiness & Browser Check */}
                    <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200/80 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wider">
                          Pre-Interview System &amp; Monitoring Check
                        </h3>
                        <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                          <span className={`px-2 py-0.5 rounded border ${browserCaps.mediaDevices ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200'}`}>
                            MediaDevices: {browserCaps.mediaDevices ? 'OK' : 'Missing'}
                          </span>
                          <span className={`px-2 py-0.5 rounded border ${browserCaps.webgl ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>
                            WebGL: {browserCaps.webgl ? 'OK' : 'Unavailable'}
                          </span>
                          <span className={`px-2 py-0.5 rounded border ${browserCaps.webxrImmersiveVR === 'supported' ? 'bg-cyan-50 text-cyan-800 border-cyan-200' : 'bg-gray-100 text-gray-600 border-gray-200'}`}>
                            WebXR VR: {browserCaps.webxrImmersiveVR}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {/* Microphone Diagnostic + Live RMS Meter */}
                        <div className="p-3 rounded-xl bg-white border border-gray-200/90 flex flex-col justify-between gap-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                                <Mic className="w-4 h-4" />
                              </div>
                              <span className="text-xs font-bold text-gray-800">Microphone Audio</span>
                            </div>
                            {micPermissionStatus === 'granted' ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                                <Check className="w-3 h-3" /> {micInputDetected ? 'Audio Signal OK' : 'Stream Granted'}
                              </span>
                            ) : micPermissionStatus === 'checking' ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-600">
                                Checking...
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                Permission Denied
                              </span>
                            )}
                          </div>

                          {micPermissionStatus === 'granted' && (
                            <div className="space-y-1">
                              <div className="flex justify-between text-[10px] text-gray-500">
                                <span>Live Input Level</span>
                                <span className="font-mono">{micAudioLevel}%</span>
                              </div>
                              <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-blue-600 transition-all duration-100"
                                  style={{ width: `${Math.min(100, micAudioLevel)}%` }}
                                />
                              </div>
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={requestMicPermission}
                            className="w-full py-1.5 px-3 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-[11px] transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                          >
                            <RotateCcw className="w-3 h-3" />
                            {micPermissionStatus === 'granted' ? 'Retest Microphone' : 'Retry Microphone Permission'}
                          </button>
                        </div>

                        {/* Camera + MediaPipe Model + Live Face Check */}
                        <div className="p-3 rounded-xl bg-white border border-gray-200/90 flex flex-col justify-between gap-2">
                          <div className="flex items-center justify-between gap-1">
                            <div className="flex items-center gap-2">
                              <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                                <Video className="w-4 h-4" />
                              </div>
                              <div>
                                <span className="text-xs font-bold text-gray-800 block">Camera &amp; MediaPipe</span>
                                <span className="text-[10px] text-gray-500">
                                  Model: {observerStatus.modelStatus}
                                  {observerStatus.delegate ? ` (${observerStatus.delegate})` : ''}
                                </span>
                              </div>
                            </div>
                            {monitoringMode === 'disabled' ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-700">
                                Disabled
                              </span>
                            ) : cameraPermissionStatus === 'granted' && observerStatus.modelStatus === 'ready' && precheckFaceStatus === 'visible' ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                                <Check className="w-3 h-3" /> Face Verified
                              </span>
                            ) : cameraPermissionStatus === 'granted' ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
                                {precheckFaceStatus === 'model_failed'
                                  ? 'Model Failed'
                                  : precheckFaceStatus === 'multiple_faces'
                                    ? 'Multiple Faces'
                                    : precheckFaceStatus === 'not_detected'
                                      ? 'No Face Visible'
                                      : 'Verifying Stream...'}
                              </span>
                            ) : cameraPermissionStatus === 'checking' ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-600">
                                Checking...
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                Unavailable
                              </span>
                            )}
                          </div>

                          {cameraPermissionStatus === 'granted' && monitoringMode === 'monitored' && (
                            <div className="w-full h-16 rounded-lg overflow-hidden bg-zinc-900 border border-zinc-200 relative">
                              <video
                                ref={previewVideoRef}
                                autoPlay
                                playsInline
                                muted
                                className="w-full h-full object-cover"
                              />
                              <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/75 text-white text-[9px] font-mono">
                                Faces: {observerStatus.visibleFaceCount}
                              </span>
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={requestCameraPermission}
                            className="w-full py-1.5 px-3 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-[11px] transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                          >
                            <RotateCcw className="w-3 h-3" />
                            {cameraPermissionStatus === 'granted' ? 'Retry Camera / MediaPipe Check' : 'Enable & Retry Camera'}
                          </button>
                        </div>

                        {/* Screen Sharing Diagnostic (getDisplayMedia) */}
                        <div className="p-3 rounded-xl bg-white border border-gray-200/90 flex flex-col justify-between gap-2 sm:col-span-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className="w-7 h-7 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
                                <Layers className="w-4 h-4" />
                              </div>
                              <div>
                                <span className="text-xs font-bold text-gray-800 block">Optional Screen Sharing (Track Telemetry)</span>
                                <span className="text-[10px] text-gray-500">Shares screen via getDisplayMedia and records start/stop interruption timestamps</span>
                              </div>
                            </div>
                            {isScreenSharing ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                                <Check className="w-3 h-3" /> Sharing Active
                              </span>
                            ) : screenSharePermissionStatus === 'denied' ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                Not Shared
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-600">
                                Optional
                              </span>
                            )}
                          </div>
                          {!isScreenSharing && (
                            <button
                              type="button"
                              onClick={requestScreenSharePermission}
                              className="w-full py-1.5 px-3 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 font-bold text-[11px] transition-colors cursor-pointer"
                            >
                              Share Screen Before Interview
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Instructions & Privacy Disclosure */}
                      <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200/80 text-[11px] text-blue-900 space-y-1">
                        <div className="font-bold flex items-center gap-1.5">
                          <Shield className="w-3.5 h-3.5 text-blue-700" />
                          Environment Guidelines &amp; Local-Only Processing Notice
                        </div>
                        <p className="text-blue-900/85 leading-relaxed">
                          Sit in a well-lit quiet space with your camera centered at eye level. All webcam frames run locally in your browser via MediaPipe FaceLandmarker—raw video images are never uploaded or saved. Only factual event counts and timestamps are stored with your authenticated session, and monitoring observations never automatically penalize your technical score.
                        </p>
                      </div>
                    </div>

                    {/* Start Interview Actions (Monitored vs Explicitly Unmonitored Practice) */}
                    <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          stopMicProbe();
                          setMonitoringMode('monitored');
                          setShowPreInterviewModal(false);
                          const firstQ = questions[currentQuestionIndex];
                          if (firstQ) {
                            const qText = firstQ.question_text || firstQ.question;
                            speakText(qText);
                          }
                        }}
                        className="flex-1 py-4 px-5 rounded-2xl bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-bold text-sm uppercase tracking-wider shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <span>
                          {Object.keys(answers).length > 0
                            ? "Resume Interview Session"
                            : "Start Placement Interview"}
                        </span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        data-testid="start-unmonitored-btn"
                        onClick={() => {
                          stopMicProbe();
                          behaviorObserverRef.current?.stopObserving();
                          if (activeStreamRef.current) {
                            activeStreamRef.current.getTracks().forEach(t => {
                              t.onended = null;
                              t.stop();
                            });
                            setActiveStream(null);
                          }
                          setIsCameraOn(false);
                          setMonitoringMode('disabled');
                          monitoringStartMsRef.current = null;
                          monitoredDurationAccumRef.current = 0;
                          setShowPreInterviewModal(false);
                          const firstQ = questions[currentQuestionIndex];
                          if (firstQ) {
                            const qText = firstQ.question_text || firstQ.question;
                            speakText(qText);
                          }
                        }}
                        className="py-4 px-4 rounded-2xl bg-gray-100 hover:bg-gray-200 text-gray-800 border border-gray-300 font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <span>Unmonitored Practice Mode</span>
                      </button>
                    </div>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>

            {/* ── VR Mode Question Evidence Modal ─────────────────────────────── */}
            <AnimatePresence>
              {showVREvidenceModal && (
                <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4 bg-zinc-950/80 backdrop-blur-md pointer-events-auto">
                  <motion.div
                    initial={{ scale: 0.95, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.95, opacity: 0 }}
                    className="relative w-full max-w-2xl bg-white border border-gray-200/90 rounded-3xl p-6 shadow-2xl text-left space-y-4 max-h-[90vh] overflow-y-auto"
                  >
                    <div className="flex items-center justify-between pb-3 border-b border-gray-200">
                      <div>
                        <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-bold uppercase tracking-wider">
                          Question Evidence & Provenance
                        </span>
                        <h3 className="text-lg font-bold text-gray-900 mt-1">
                          {questions[currentQuestionIndex]?.question_id}: {questions[currentQuestionIndex]?.round}
                        </h3>
                      </div>
                      <button
                        onClick={() => setShowVREvidenceModal(false)}
                        className="px-3.5 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold transition-colors cursor-pointer"
                      >
                        Close
                      </button>
                    </div>

                    <QuestionSourceCard
                      question={questions[currentQuestionIndex]}
                      targetRole={targetRole}
                      targetCompany={targetCompany}
                    />
                  </motion.div>
                </div>
              )}
            </AnimatePresence>
            <AnimatePresence>
              {gradeResult && (
                <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4 text-white pointer-events-auto">
                  <div className="absolute inset-0 bg-zinc-950/70 backdrop-blur-sm" />

                  <motion.div
                    initial={{ scale: 0.95, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="relative w-full max-w-4xl bg-zinc-900 border border-zinc-800 rounded-3xl p-6 shadow-2xl z-10 space-y-6 max-h-[92vh] overflow-y-auto"
                  >
                    <div className="text-center space-y-3">
                      <div className="w-14 h-14 bg-emerald-900/30 border border-emerald-500 rounded-xl flex items-center justify-center text-emerald-400 mx-auto shadow-sm">
                        <CheckCircle className="w-8 h-8 font-black" />
                      </div>
                      <div>
                        <span className="text-[10px] uppercase tracking-widest font-bold text-cyan-400 font-mono">Official Placement Evaluation Report</span>
                        <h3 className="text-2xl font-black text-zinc-100 mt-1">{gradeResult.company || targetCompany} — {gradeResult.role || targetRole}</h3>
                        <p className="text-xs text-zinc-300 mt-1">{gradeResult.hiring_summary || "Comprehensive rubric evaluation based on recorded responses."}</p>
                      </div>
                    </div>

                    {/* Overall Score & Summary Counts Grid */}
                    {(() => {
                      const qEvals = Array.isArray(gradeResult.question_evaluations) ? gradeResult.question_evaluations : [];
                      const sm = gradeResult.summary_metrics || {
                        total_questions_asked: qEvals.length || questions.length,
                        correct_count: qEvals.filter((q: any) => q.answer_status === 'correct' || q.score >= 70).length,
                        partially_correct_count: qEvals.filter((q: any) => q.answer_status === 'partially_correct' || (q.score >= 35 && q.score < 70)).length,
                        incorrect_count: qEvals.filter((q: any) => q.answer_status === 'incorrect' || (q.is_answered && q.score < 35)).length,
                        unanswered_count: qEvals.filter((q: any) => q.answer_status === 'unanswered' || !q.is_answered).length,
                        total_marks_awarded: qEvals.reduce((acc: number, q: any) => acc + (q.marks_awarded ?? q.score ?? 0), 0),
                        total_marks_deducted: qEvals.reduce((acc: number, q: any) => acc + (q.marks_deducted ?? (100 - (q.score ?? 0))), 0),
                        total_max_marks: (qEvals.length || questions.length) * 100
                      };
                      return (
                        <div className="space-y-3">
                          <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-2xl flex items-center justify-between gap-4 flex-wrap">
                            <div className="space-y-1">
                              <span className="text-[10px] uppercase font-bold text-cyan-400 font-mono">Overall Assessment Summary</span>
                              <div className="text-xs text-zinc-300 font-mono">
                                Decision: <span className="text-white font-bold">{gradeResult.hiring_decision}</span> • Percentile: <span className="text-white font-bold">{gradeResult.percentile_estimate}</span>
                              </div>
                              <div className="text-xs text-zinc-400 font-mono">
                                Total Marks Awarded: <span className="text-emerald-400 font-bold">{sm.total_marks_awarded} / {sm.total_max_marks}</span> • Marks Deducted: <span className="text-rose-400 font-bold">-{sm.total_marks_deducted}</span>
                              </div>
                            </div>
                            <div className="flex gap-2">
                              <div className="p-3 bg-cyan-950 border border-cyan-800 rounded-xl text-center min-w-[84px]">
                                <span className="text-2xl font-black text-cyan-400 leading-none block">{gradeResult.overall_score ?? 0}%</span>
                                <span className="text-[8px] font-mono text-cyan-400 font-bold block uppercase tracking-widest mt-1">OVERALL SCORE</span>
                              </div>
                              <div className="p-3 bg-zinc-900 border border-zinc-800 rounded-xl text-center min-w-[64px]">
                                <span className="text-2xl font-black text-white leading-none block">{gradeResult.overall_grade || "B"}</span>
                                <span className="text-[8px] font-mono text-zinc-300 font-bold block uppercase tracking-widest mt-1">GRADE</span>
                              </div>
                            </div>
                          </div>

                          {/* 5-Box Question Count Breakdown */}
                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                            <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-center">
                              <span className="text-lg font-black text-zinc-100 block">{sm.total_questions_asked}</span>
                              <span className="text-[9px] font-mono uppercase text-zinc-400 font-bold">Asked ({sm.answered_count ?? (sm.total_questions_asked - sm.unanswered_count)} Ans)</span>
                            </div>
                            <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-800/60 text-center">
                              <span className="text-lg font-black text-emerald-400 block">{sm.correct_count}</span>
                              <span className="text-[9px] font-mono uppercase text-emerald-300 font-bold">Correct</span>
                            </div>
                            <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-800/60 text-center">
                              <span className="text-lg font-black text-amber-400 block">{sm.partially_correct_count}</span>
                              <span className="text-[9px] font-mono uppercase text-amber-300 font-bold">Partially Correct</span>
                            </div>
                            <div className="p-3 rounded-xl bg-rose-950/30 border border-rose-800/60 text-center">
                              <span className="text-lg font-black text-rose-400 block">{sm.incorrect_count}</span>
                              <span className="text-[9px] font-mono uppercase text-rose-300 font-bold">Incorrect</span>
                            </div>
                            <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-700 text-center col-span-2 sm:col-span-1">
                              <span className="text-lg font-black text-zinc-400 block">{sm.unanswered_count}</span>
                              <span className="text-[9px] font-mono uppercase text-zinc-400 font-bold">Unanswered</span>
                            </div>
                          </div>

                          {/* Core Assessment Metrics: Technical Accuracy, Answer Relevance, Communication Assessment */}
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                            <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800">
                              <span className="text-[9px] font-mono uppercase font-bold text-cyan-400 block">Technical Accuracy</span>
                              <span className="text-lg font-black text-white">{typeof gradeResult.technical_accuracy === 'number' ? `${gradeResult.technical_accuracy}%` : `${gradeResult.overall_score ?? 0}%`}</span>
                            </div>
                            <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800">
                              <span className="text-[9px] font-mono uppercase font-bold text-indigo-400 block">Answer Relevance</span>
                              <span className="text-lg font-black text-white">{typeof gradeResult.answer_relevance === 'number' ? `${gradeResult.answer_relevance}%` : 'Measured'}</span>
                            </div>
                            <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800">
                              <span className="text-[9px] font-mono uppercase font-bold text-emerald-400 block">Communication Assessment</span>
                              {gradeResult.communication_assessment?.status === 'evaluated' ? (
                                <span className="text-lg font-black text-emerald-300">{gradeResult.communication_assessment.score}%</span>
                              ) : (
                                <span className="text-xs font-bold text-amber-300 block mt-0.5">Insufficient Evidence</span>
                              )}
                              {gradeResult.communication_assessment?.summary && (
                                <span className="text-[10px] text-zinc-400 block mt-0.5 leading-tight">{gradeResult.communication_assessment.summary}</span>
                              )}
                            </div>
                          </div>

                          {/* Documented Rubric Card */}
                          {gradeResult.documented_rubric && (
                            <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-[10px] text-zinc-300 space-y-1">
                              <span className="text-[9px] font-mono uppercase font-bold text-zinc-400 block">Documented Scoring Rubric</span>
                              <p>{gradeResult.documented_rubric.formula}</p>
                              <p className="text-zinc-400">{gradeResult.documented_rubric.notes}</p>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Question-by-Question Detailed Transcript, Rubric & Marks Breakdown */}
                    {Array.isArray(gradeResult.question_evaluations) && gradeResult.question_evaluations.length > 0 && (
                      <div className="space-y-3 pt-3 border-t border-zinc-800">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] uppercase font-bold tracking-widest text-cyan-400 font-mono">
                            Question-by-Question Evaluation ({gradeResult.question_evaluations.length} Questions)
                          </span>
                          {gradeResult.coding_execution_capabilities && (
                            <span className="text-[9px] font-mono text-amber-300 bg-amber-950/50 border border-amber-800/60 px-2 py-0.5 rounded">
                              Coding: Static AST &amp; Complexity Rubric (No Live Sandbox)
                            </span>
                          )}
                        </div>
                        <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                          {gradeResult.question_evaluations.map((qe: any, idx: number) => {
                            const status = qe.answer_status || (!qe.is_answered ? 'unanswered' : qe.score >= 70 ? 'correct' : qe.score >= 35 ? 'partially_correct' : 'incorrect');
                            const awarded = qe.marks_awarded ?? qe.score ?? 0;
                            const deducted = qe.marks_deducted ?? (100 - awarded);
                            const statusBadge =
                              status === 'correct'
                                ? 'bg-emerald-950/70 border-emerald-600 text-emerald-300'
                                : status === 'partially_correct'
                                  ? 'bg-amber-950/70 border-amber-600 text-amber-300'
                                  : status === 'incorrect'
                                    ? 'bg-rose-950/70 border-rose-600 text-rose-300'
                                    : 'bg-zinc-800 border-zinc-700 text-zinc-400';
                            return (
                              <div key={qe.question_id || idx} className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2 text-xs">
                                <div className="flex items-start justify-between gap-2 flex-wrap">
                                  <div className="font-bold text-zinc-100">
                                    <span className="text-cyan-400 font-mono mr-1.5">{qe.question_id || `Q${idx + 1}`}</span>
                                    <span className="text-zinc-400 text-[10px] font-mono mr-2">[{qe.round}]</span>
                                    {qe.question_text || qe.canonical_title}
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0 font-mono text-[10px]">
                                    <span className={`px-2 py-0.5 rounded border uppercase font-bold ${statusBadge}`}>
                                      {status.replace('_', ' ')}
                                    </span>
                                    <span className="px-2 py-0.5 rounded bg-emerald-950/50 border border-emerald-800 text-emerald-300 font-bold">
                                      +{awarded} Marks
                                    </span>
                                    <span className="px-2 py-0.5 rounded bg-rose-950/50 border border-rose-800 text-rose-300 font-bold">
                                      -{deducted} Deducted
                                    </span>
                                  </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1 text-[11px]">
                                  <div className="p-2.5 rounded-lg bg-zinc-900/80 border border-zinc-800">
                                    <span className="font-mono text-[9px] uppercase font-bold text-zinc-400 block mb-1">Candidate Response / Transcript:</span>
                                    <p className="text-zinc-200 whitespace-pre-wrap break-words">
                                      {qe.candidate_answer ? `"${qe.candidate_answer}"` : <span className="italic text-zinc-500">No response recorded (Unanswered)</span>}
                                    </p>
                                    {qe.submitted_code && (
                                      <pre className="mt-2 p-2 rounded bg-zinc-950 border border-zinc-800 text-[10px] font-mono text-cyan-300 overflow-x-auto">
                                        {qe.submitted_code}
                                      </pre>
                                    )}
                                    {qe.code_execution_result && (
                                      <div className="mt-1.5 p-2 rounded bg-zinc-950 border border-zinc-800 text-[10px] font-mono">
                                        <span className={qe.code_execution_result.status === 'passed' ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                                          [{qe.code_execution_result.language?.toUpperCase()} Execution: {qe.code_execution_result.status?.toUpperCase()}]
                                        </span>
                                        {qe.code_execution_result.output && (
                                          <div className="text-zinc-300 mt-0.5">{qe.code_execution_result.output}</div>
                                        )}
                                        {qe.code_execution_result.error && (
                                          <div className="text-rose-400 mt-0.5">{qe.code_execution_result.error}</div>
                                        )}
                                      </div>
                                    )}
                                  </div>

                                  <div className="p-2.5 rounded-lg bg-zinc-900/80 border border-zinc-800 space-y-1.5">
                                    <div>
                                      <span className="font-mono text-[9px] uppercase font-bold text-emerald-400 block">Correct-Answer Explanation &amp; Reference:</span>
                                      <p className="text-zinc-300">{qe.expected_answer_summary || "Core domain engineering concepts and trade-off analysis."}</p>
                                    </div>
                                    {(typeof qe.technical_accuracy === 'number' || typeof qe.answer_relevance === 'number') && (
                                      <div className="flex flex-wrap gap-2 text-[9px] font-mono text-zinc-300 pt-1">
                                        <span className="px-1.5 py-0.5 rounded bg-zinc-950 border border-zinc-800">
                                          Tech Accuracy: <strong>{qe.technical_accuracy ?? qe.score}%</strong>
                                        </span>
                                        <span className="px-1.5 py-0.5 rounded bg-zinc-950 border border-zinc-800">
                                          Relevance: <strong>{qe.answer_relevance ?? 0}%</strong>
                                        </span>
                                      </div>
                                    )}
                                    {Array.isArray(qe.missing_concepts) && qe.missing_concepts.length > 0 && (
                                      <div>
                                        <span className="font-mono text-[9px] uppercase font-bold text-rose-400 block">What Was Missed:</span>
                                        <p className="text-rose-200/90">{qe.missing_concepts.join('; ')}</p>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Interview Monitoring Summary (Authentic Browser Telemetry, Separate from Assessment Scores) */}
                    {gradeResult.proctoring_report && (
                      <div data-testid="monitoring-summary-section" className="space-y-3 pt-3 border-t border-zinc-800">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[10px] uppercase font-bold tracking-widest text-purple-400 font-mono">
                            Interview Monitoring Summary (Browser MediaPipe &amp; Session Telemetry)
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded bg-zinc-950 border border-zinc-700 text-zinc-200 font-mono text-[10px] font-bold uppercase">
                              Status: {gradeResult.proctoring_report.monitoring_status || 'unavailable'}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-zinc-950 border border-zinc-700 text-cyan-300 font-mono text-[10px] font-bold">
                              Duration: {Math.round((gradeResult.proctoring_report.monitored_duration_ms || 0) / 1000)}s
                            </span>
                            <span className="px-2 py-0.5 rounded bg-purple-950/60 border border-purple-700 text-purple-200 font-mono text-[10px] font-bold">
                              {gradeResult.proctoring_report.interpretation?.integrity_status || 'Monitoring Data Unavailable'}
                            </span>
                          </div>
                        </div>

                        {gradeResult.proctoring_report.monitoring_status === 'unavailable' &&
                          (!gradeResult.proctoring_report.observed_events?.event_timeline ||
                            gradeResult.proctoring_report.observed_events.event_timeline.length === 0) ? (
                          <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-700/60 text-amber-200 text-xs">
                            Monitoring data unavailable — {gradeResult.proctoring_report.monitoring_unavailable_reason || 'No camera or MediaPipe telemetry events were recorded for this session.'}
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
                            {/* Column 1: Observed Counts & Interruptions */}
                            <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1.5">
                              <span className="text-[9px] font-mono uppercase font-bold text-cyan-400 block">
                                1. Observed Hardware &amp; Face Visibility Events
                              </span>
                              <div className="grid grid-cols-2 gap-1 text-zinc-300 font-mono text-[10px]">
                                <span>Camera / Mic Permission:</span>
                                <span className="text-white font-bold">
                                  {gradeResult.proctoring_report.observed_events?.camera_permission} / {gradeResult.proctoring_report.observed_events?.microphone_permission || 'unknown'}
                                </span>
                                <span>Face Visibility Checks:</span>
                                <span className="text-emerald-400 font-bold">{gradeResult.proctoring_report.observed_events?.face_present_checks ?? 0}</span>
                                <span>Face Absence Intervals:</span>
                                <span className="text-amber-400 font-bold">
                                  {gradeResult.proctoring_report.observed_events?.face_missing_count ?? 0} ({Math.round((gradeResult.proctoring_report.observed_events?.face_missing_duration_ms || 0) / 1000)}s)
                                </span>
                                <span>Multiple Faces Events:</span>
                                <span className="text-rose-400 font-bold">{gradeResult.proctoring_report.observed_events?.multiple_faces_count ?? 0}</span>
                                <span>Sustained Head Orientation:</span>
                                <span className="text-zinc-200 font-bold">
                                  {gradeResult.proctoring_report.observed_events?.head_movement_count ?? 0} (L:{gradeResult.proctoring_report.observed_events?.head_orientation_counts?.left ?? 0} R:{gradeResult.proctoring_report.observed_events?.head_orientation_counts?.right ?? 0} D:{gradeResult.proctoring_report.observed_events?.head_orientation_counts?.down ?? 0})
                                </span>
                                <span>Tab Visibility Changes:</span>
                                <span className="text-amber-400 font-bold">
                                  {gradeResult.proctoring_report.observed_events?.tab_switch_count ?? 0} ({Math.round((gradeResult.proctoring_report.observed_events?.tab_hidden_duration_ms || 0) / 1000)}s)
                                </span>
                                <span>Camera / Mic Interruptions:</span>
                                <span className="text-zinc-200 font-bold">
                                  {gradeResult.proctoring_report.observed_events?.camera_disconnect_count ?? 0} cam / {gradeResult.proctoring_report.observed_events?.mic_interruptions ?? 0} mic
                                </span>
                                <span>Inference Errors (Separate):</span>
                                <span className="text-zinc-400 font-bold">{gradeResult.proctoring_report.observed_events?.inference_error_count ?? 0}</span>
                              </div>
                            </div>

                            {/* Column 2: Summary, Limitations & Practice Notes */}
                            <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2">
                              <span className="text-[9px] font-mono uppercase font-bold text-amber-400 block">
                                2. Monitoring Context, Limitations &amp; Notes
                              </span>
                              <p className="text-zinc-200 text-[11px] leading-relaxed">
                                {gradeResult.proctoring_report.interpretation?.practice_feedback_summary || gradeResult.proctoring_report.interpretation?.summary}
                              </p>
                              {Array.isArray(gradeResult.proctoring_report.interpretation?.limitations) && (
                                <ul className="space-y-1 text-[10px] text-zinc-400 list-disc pl-4">
                                  {gradeResult.proctoring_report.interpretation.limitations.map((lim: string, i: number) => (
                                    <li key={i}>{lim}</li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Timestamped Monitoring Event History */}
                        {Array.isArray(gradeResult.proctoring_report.observed_events?.event_timeline) &&
                          gradeResult.proctoring_report.observed_events.event_timeline.length > 0 && (
                            <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1.5">
                              <span className="text-[9px] font-mono uppercase font-bold text-zinc-400 block">
                                Timestamped Monitoring Event History ({gradeResult.proctoring_report.observed_events.event_timeline.length})
                              </span>
                              <div className="max-h-28 overflow-y-auto space-y-1 font-mono text-[10px]">
                                {gradeResult.proctoring_report.observed_events.event_timeline.map((ev: any, idx: number) => (
                                  <div key={idx} className="flex items-start justify-between gap-2 text-zinc-300 border-b border-zinc-900 pb-0.5">
                                    <span className="text-cyan-400 shrink-0">{ev.iso_time ? ev.iso_time.slice(11, 19) : ev.timestamp}</span>
                                    <span className="font-bold text-white shrink-0">{ev.event_type}</span>
                                    <span className="text-zinc-400 truncate flex-1 text-right">{ev.details}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                      </div>
                    )}

                    {/* Strengths & Weaknesses checklists */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-zinc-800">

                      {/* Strengths */}
                      <div className="space-y-2">
                        <span className="text-[9px] uppercase font-bold tracking-widest text-emerald-500 font-mono block">Top Identified Strengths:</span>
                        <div className="space-y-1.5">
                          {gradeResult.top_3_strengths?.map((str: string, index: number) => (
                            <div key={index} className="flex gap-2 items-start text-[11px] text-zinc-300">
                              <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full shrink-0 mt-1.5" />
                              <span>{str}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Weaknesses */}
                      <div className="space-y-2">
                        <span className="text-[9px] uppercase font-bold tracking-widest text-rose-500 font-mono block">Action items for improvement:</span>
                        <div className="space-y-1.5">
                          {gradeResult.top_3_weak_areas?.map((weak: string, index: number) => (
                            <div key={index} className="flex gap-2 items-start text-[11px] text-zinc-300">
                              <span className="w-1.5 h-1.5 bg-rose-500 rounded-full shrink-0 mt-1.5" />
                              <span>{weak}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Personalized Improvement Plan */}
                    {gradeResult.personalized_improvement_plan && gradeResult.personalized_improvement_plan.length > 0 && (
                      <div className="space-y-2 pt-4 border-t border-zinc-800">
                        <span className="text-[9px] uppercase font-bold tracking-widest text-indigo-400 font-mono block">Personalized Improvement Plan:</span>
                        <div className="space-y-2">
                          {gradeResult.personalized_improvement_plan.map((plan: any, i: number) => (
                            <div key={i} className="bg-indigo-950/20 border border-indigo-900/50 p-3 rounded-lg text-[10px]">
                              <div className="font-bold text-indigo-300 mb-1">{plan.area}</div>
                              <div className="text-zinc-300 grid grid-cols-[auto_1fr] gap-x-2 gap-y-1">
                                <span className="font-mono text-zinc-400 font-bold">Problem:</span> <span>{plan.problem_observed}</span>
                                <span className="font-mono text-zinc-400 font-bold">Fix:</span> <span>{plan.how_to_fix}</span>
                                <span className="font-mono text-zinc-400 font-bold">Resource:</span> <span>{plan.resource} ({plan.timeline})</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        onClick={() => {
                          setGradeResult(null);
                          navigate('/?tab=roadmap');
                        }}
                        className="w-full py-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl font-bold uppercase text-xs tracking-wider cursor-pointer shadow-md transition-all text-center block"
                      >
                        Update Career Roadmap from Assessment
                      </button>
                      <button
                        onClick={() => {
                          setGradeResult(null);
                          navigate('/');
                        }}
                        className="w-full py-4 bg-cyan-500 hover:bg-cyan-600 text-zinc-950 rounded-xl font-bold uppercase text-xs tracking-wider cursor-pointer shadow-md transition-all text-center block"
                      >
                        Return to Dashboard
                      </button>
                    </div>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>
          </div>

      {/* A-Frame Scene Space Rendering */}
      {isVRActive ? (
        <VRScene
          daylight={daylight}
          INTERVIEWERS={INTERVIEWERS}
          cameraRigPos={cameraRigPos}
          cameraZ={cameraZ}
          targetCompany={targetCompany}
          doorRotationY={doorRotationY}
          isTechnicalRound={isTechnicalRound}
          selectedInterviewer={selectedInterviewer}
          secondaryInterviewer={secondaryInterviewer}
          avatarState={avatarState}
          escapeAframeText={escapeAframeText}
          monitorReport={monitorReport}
          loadingQuestions={loadingQuestions}
          currentQuestionIndex={currentQuestionIndex}
          questions={questions}
          targetRole={targetRole}
          candidateSkills={candidateSkills}
          ROUNDS={ROUNDS}
          currentRoundIndex={currentRoundIndex}
          getExpectedPointsString={getExpectedPointsString}
          isMicOn={isMicOn}
          isSpeaking={isSpeaking}
          isEvaluatingAnswer={isEvaluatingAnswer}
          selectedOption={inputText}
          hasDraftAnswer={Boolean(
            inputText.trim() ||
            (liveFinalTranscript + ' ' + liveInterimTranscript).trim() ||
            ((questions[currentQuestionIndex]?.question_id && codeAnswers[questions[currentQuestionIndex]?.question_id])
              ? codeAnswers[questions[currentQuestionIndex]?.question_id].replace(/\/\/\s*Write your code here\.*/gi, '').trim().length > 0
              : false)
          )}
          vrPresentationMode={vrPresentationMode}
          isCardboardStereo={isCardboardStereo}
          isWebXRImmersed={isWebXRImmersed}
          lensDistortionEnabled={lensDistortionEnabled}
          monitoringStatusLabel={
            monitoringMode === 'disabled'
              ? 'Unmonitored Practice'
              : (isWebXRImmersed || isCardboardStereo)
                ? 'VR Occlusion Active (Mic Active)'
                : (isCameraOn && observerStatus.modelStatus === 'ready')
                  ? 'MediaPipe Active'
                  : 'Camera Unavailable'
          }
          onGamepadStatusChange={(name: string | null) => setConnectedGamepadName(name)}
          onStereoStatusChange={(st: { active: boolean; eyeSep?: number; reason?: string }) => {
            setStereoRuntimeStatus(st);
            if (!st.active && st.reason && isCardboardStereo) {
              setErrorMessage(`${st.reason}. Showing fullscreen 3D view instead of stereoscopic split.`);
            }
          }}
          onRepeatQuestion={() => {
            const activeQ = questions[currentQuestionIndex];
            if (activeQ) speakText(activeQ.question_text || activeQ.question);
          }}
          onToggleVoiceAnswer={toggleListen}
          onSubmitAnswer={() => {
            const qId = questions[currentQuestionIndex]?.question_id;
            const rawCode = (qId && codeAnswers[qId]) ? codeAnswers[qId].replace(/\/\/\s*Write your code here\.*/gi, '').trim() : '';
            const payloadText = (liveFinalTranscript + ' ' + liveInterimTranscript).trim() || inputText.trim() || (rawCode ? `[Code Submission]\n${rawCode}` : '');
            if (payloadText) {
              handleUserMessage(payloadText);
            }
          }}
          onNextQuestion={() => advanceToNextQuestion(answers)}
          onSelectAptitudeOption={(optIdx: number) => {
            const opts = questions[currentQuestionIndex]?.aptitude_options;
            if (Array.isArray(opts) && opts[optIdx]) {
              const letter = ['A', 'B', 'C', 'D'][optIdx] || String(optIdx + 1);
              const val = `Option ${letter}: ${opts[optIdx]}`;
              setInputText(val);
              setLiveFinalTranscript(val);
            }
          }}
          onFinishInterview={handleGenerateEvaluationReport}
          onExitHeadset={exitVRMode}
          onExitVRView={() => {
            exitVRMode();
            setIsVRActive(false);
            const safeIdx = Math.min(currentQuestionIndex, Math.max(0, questions.length - 1));
            persistSessionProgress(
              questions[safeIdx]?.question_id || 'Q001',
              safeIdx + 1,
              answers,
              questions.length > 0 && currentQuestionIndex >= questions.length
            );
          }}
          onOpenCodingEditor={() => {
            if (isWebXRImmersed || isCardboardStereo) {
              exitVRMode();
              setIsVRActive(false);
            } else {
              setShowVrCodeModal(true);
            }
          }}
          onWebXRStateChange={(immersed: boolean) => {
            setIsWebXRImmersed(immersed);
            if (immersed) {
              setIsCardboardStereo(false);
              vrHeadsetUsedRef.current = true;
              behaviorObserverRef.current?.setPausedForVR(true);
              setBehaviorLogs(prev => [
                ...prev,
                { timestamp: Date.now(), marker: 'VR_IMMERSION_STARTED', confidence: 1.0, details: 'Entered genuine WebXR immersive headset session' }
              ]);
            } else {
              behaviorObserverRef.current?.setPausedForVR(false);
              setBehaviorLogs(prev => [
                ...prev,
                { timestamp: Date.now(), marker: 'VR_IMMERSION_ENDED', confidence: 1.0, details: 'Exited WebXR immersive headset session' }
              ]);
            }
          }}
        />

      ) : (
        <div className="min-h-screen w-full bg-[#f8fafc] flex flex-col z-20 pointer-events-auto overflow-y-auto">
            {/* 1. Dynamic Header matching reference image */}
            <InterviewHeader
              company={targetCompany}
              role={targetRole}
              setId={activeSetId}
              currentQuestionIndex={currentQuestionIndex}
              totalQuestions={questions.length}
              timeLeft={timeLeft}
              isLiveConnected={geminiLiveClient?.isConnected() ?? false}
              onEndInterview={handleEndInterview}
              onSwitchToVR={() => {
                setIsVRActive(true);
                persistSessionProgress(
                  questions[currentQuestionIndex]?.question_id || 'Q001',
                  currentQuestionIndex + 1,
                  answers,
                  false
                );
              }}
            />

            {/* 2. Main 3-Column Responsive Grid matching reference image visual hierarchy */}
            <main className="flex-1 p-4 md:p-6 max-w-[1600px] w-full mx-auto grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              {/* LEFT COLUMN: AI Interviewer Avatar + Audio Waveform & Status */}
              <div className="xl:col-span-3 flex flex-col gap-4">
                <AIInterviewerCard
                  isSpeaking={isSpeaking}
                  avatarState={avatarState}
                  company={targetCompany}
                  onToggleSpeaking={handleToggleSpeaking}
                  onReplayVoice={() => {
                    const activeQ = questions[currentQuestionIndex];
                    if (activeQ) {
                      const qText = activeQ.question_text || activeQ.question;
                      speakText(qText);
                    }
                  }}
                />

                {/* Optional Candidate Live Webcam Stream */}
                {isCameraOn && (
                  <div className="w-full bg-white border border-gray-200/90 rounded-2xl p-3 shadow-xs relative overflow-hidden">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-bold text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        Candidate Camera
                      </span>
                    </div>
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full rounded-xl aspect-video object-cover bg-gray-900 border border-gray-200"
                    />
                  </div>
                )}
              </div>

              {/* MIDDLE COLUMN: Question Card + Dual Separate Transcripts + Voice Controls */}
              <div className="xl:col-span-6 flex flex-col gap-5">
                {currentQuestionIndex < questions.length ? (
                  <>
                    {/* Canonical Question Card with Metadata & Source Provenance */}
                    <CanonicalQuestionCard
                      question={questions[currentQuestionIndex]}
                      index={currentQuestionIndex}
                      totalQuestions={questions.length}
                      role={targetRole}
                      company={targetCompany}
                      selectedOption={inputText}
                      onSelectOption={(opt) => {
                        setInputText(opt);
                        setLiveFinalTranscript(opt);
                      }}
                      codeValue={codeAnswers[questions[currentQuestionIndex]?.question_id] || '// Write your code here...'}
                      codeExecutionResult={codeExecutionResults[questions[currentQuestionIndex]?.question_id]}
                      onCodeExecutionResult={(execRes) => {
                        const qId = questions[currentQuestionIndex]?.question_id;
                        if (qId) {
                          setCodeExecutionResults(prev => ({ ...prev, [qId]: execRes }));
                        }
                      }}
                      onCodeChange={(val) => {
                        const qId = questions[currentQuestionIndex]?.question_id;
                        if (qId) {
                          setCodeAnswers(prev => ({ ...prev, [qId]: val }));
                        }
                      }}
                      onSubmitCode={() => {
                        const qId = questions[currentQuestionIndex]?.question_id;
                        const rawCode = (qId && codeAnswers[qId]) ? codeAnswers[qId].replace(/\/\/\s*Write your code here\.*/gi, '').trim() : '';
                        const spokenOrTyped = (liveFinalTranscript + ' ' + liveInterimTranscript).trim() || inputText.trim();
                        const submission = spokenOrTyped || (rawCode ? `[Code Submission]\n${rawCode}` : '');
                        if (submission) {
                          handleUserMessage(submission);
                        }
                      }}
                    />

                    {/* Dual Separate Transcripts: AI Spoken Transcript vs Candidate Live Speech Transcript */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Left: AI Spoken Transcript Only */}
                      <AITranscriptCard
                        spokenText={aiSpeech || questions[currentQuestionIndex]?.question_text || questions[currentQuestionIndex]?.question || ""}
                        duration="00:00 - 00:08"
                        isSpeaking={isSpeaking}
                      />

                      {/* Right: Candidate Live Speech Transcript Only */}
                      <CandidateTranscriptCard
                        liveTranscript={liveFinalTranscript}
                        interimTranscript={liveInterimTranscript}
                        isMicOn={isMicOn}
                        duration="00:00 - 00:14"
                      />
                    </div>

                    {/* Dynamic Voice Controls & Action Submissions */}
                    <VoiceControls
                      isMicOn={isMicOn}
                      onToggleMic={toggleListen}
                      isCameraOn={isCameraOn}
                      onToggleCamera={toggleCamera}
                      onSubmitAnswer={() => {
                        const qId = questions[currentQuestionIndex]?.question_id;
                        const rawCode = (qId && codeAnswers[qId]) ? codeAnswers[qId].replace(/\/\/\s*Write your code here\.*/gi, '').trim() : '';
                        const ans = (liveFinalTranscript + ' ' + liveInterimTranscript).trim() || inputText.trim() || (rawCode ? `[Code Submission]\n${rawCode}` : '');
                        if (ans) {
                          handleUserMessage(ans);
                        }
                      }}
                      canSubmit={Boolean(
                        (liveFinalTranscript + ' ' + liveInterimTranscript).trim() ||
                        inputText.trim() ||
                        ((questions[currentQuestionIndex]?.question_id && codeAnswers[questions[currentQuestionIndex]?.question_id])
                          ? codeAnswers[questions[currentQuestionIndex]?.question_id].replace(/\/\/\s*Write your code here\.*/gi, '').trim().length > 0
                          : false)
                      )}
                      inputText={inputText}
                      onInputTextChange={(val) => {
                        setInputText(val);
                        setLiveFinalTranscript(val);
                      }}
                      disabled={loadingQuestions || isEvaluatingAnswer}
                    />
                  </>
                ) : (
                  /* Completed State Screen */
                  <div className="w-full bg-white border border-gray-200/90 rounded-2xl p-10 shadow-xs flex flex-col items-center justify-center text-center space-y-5">
                    <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shadow-xs">
                      <CheckCircle className="w-8 h-8" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-black text-gray-900 tracking-tight">
                        Interview Concluded
                      </h2>
                      <p className="text-sm text-gray-600 max-w-md mx-auto mt-2 leading-relaxed">
                        You have answered all {questions.length} canonical interview questions. Click below to evaluate your responses against the engineering rubrics and view your placement report.
                      </p>
                    </div>

                    {assessmentError && (
                      <div className="w-full max-w-md p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs text-left flex items-start gap-2.5">
                        <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                        <div className="flex-1">
                          <span className="font-bold block">Assessment Error</span>
                          <span>{assessmentError}</span>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        disabled={isGrading}
                        onClick={handleGenerateEvaluationReport}
                        className="py-3.5 px-8 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 active:scale-95 text-white text-xs font-bold uppercase tracking-wider shadow-md transition-all flex items-center gap-2 cursor-pointer"
                      >
                        {isGrading ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Evaluating Answers &amp; Generating Report...</span>
                          </>
                        ) : (
                          <>
                            <ClipboardCheck className="w-4 h-4" />
                            <span>{assessmentError ? 'Retry Final Report Assessment' : 'Assess & View Final Report'}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* RIGHT COLUMN: Dynamic Canonical Question Queue Grouped By Rounds */}
              <div className="xl:col-span-3 flex flex-col h-[calc(100vh-110px)] sticky top-20">
                <QuestionQueue
                  questions={questions}
                  currentQuestionIndex={currentQuestionIndex}
                  answers={answers}
                  onSelectQuestion={handleSelectQuestion}
                />
              </div>
            </main>
          </div>
        )}
      </div>
      );
}

      // 8 robust, tailored local questions per stage matching exact 6-round schema
      function getFallbackLocalQuestions(roundType: string, role: string, company: string, skills: string) {
  const norm = (roundType || "").toLowerCase();

      if (norm.includes("intro") || norm.includes("self")) {
    return [
      {
        id: 1,
      question: `Welcome! Please perform a professional self-introduction, focusing on your match for the ${role} role at ${company}.`,
      follow_up: "What is the single most unique strength you mention that sets you apart?",
      expected_points: ["Clearly states school, primary studies, and key skillsets", "Connects background context with the target vacancy", "Mentions relevant practical project results"]
      },
      {
        id: 2,
      question: `What motivated you to transition into technology and target ${role} positions?`,
      follow_up: "Can you name one engineering trend in this space that keeps you excited?",
      expected_points: ["Expresses authentic interest in development and tooling", "Connects motivations with specific learning milestones", "Demonstrates alignment with career path progression"]
      },
      {
        id: 3,
      question: `Which programming languages and frameworks in your resume (${skills}) do you consider your superpowers?`,
      follow_up: "How did you adoption curves look when adopting these technologies?",
      expected_points: ["Identifies 1 or 2 specific languages with confident description", "Highlights production use or project repository build history", "Analyzes runtime framework benefits or constraints"]
      },
      {
        id: 4,
      question: "Can you describe your favorite academic project, its target audience, and why you built it?",
      follow_up: "How did you validate that your design resolved the key needs of the target audience?",
      expected_points: ["Defines problem statement and target audience perfectly", "Highlights software architecture or database choice justification", "Shows user empathy and business value context"]
      },
      {
        id: 5,
      question: "How do you organize your workflow and prioritize deliverables when managing multiple project deadlines?",
      follow_up: "What tools or frameworks do you employ to keep yourself accountable?",
      expected_points: ["Discusses scheduling methods, sprints, or prioritisation heuristics", "Shows capability to track tasks and communicate delays early", "Maintains productivity under tight deadlines"]
      },
      {
        id: 6,
      question: `Why did you apply to ${company} specifically? What research did you do on our product ecosystem?`,
      follow_up: "Is there any specific product feature of ours you believe has immediate room for improvement?",
      expected_points: ["Demonstrates genuine research on company services/insights", "Articulates how their skills directly fuel company priorities", "Brings positive constructive product recommendations"]
      },
      {
        id: 7,
      question: "Tell us about a time when you had to learn an unfamiliar technical concept or API in a compressed timeframe.",
      follow_up: "How did you ensure your quality did not suffer while racing against the clock?",
      expected_points: ["Explains rapid assimilation strategy step-by-step", "Illustrates asking active technical questions vs isolated debugging", "Delivered functional proof-of-concept successfully"]
      },
      {
        id: 8,
      question: "How do you approach team collaboration when a teammate strongly disagrees with your technical design or PR?",
      follow_up: "What criteria do you use to compromise without sacrificing codebase quality?",
      expected_points: ["Prioritizes collaborative dialogue and code review objectivity", "Focuses on benchmarks and specifications rather than user ego", "Drives to a unified, documented agreement team-first"]
      }
      ];
  } else if (norm.includes("aptitude")) {
    return [
      {
        id: 1,
      question: "A train running at the speed of 60 km/hr crosses a stationary light pole in exactly 9 seconds. What is the length of the train in meters?",
      follow_up: "If the train had to cross a 150-meter platform instead, how much time would it take?",
      expected_points: ["Converts speed from km/hr to m/s by multiplying by 5/18", "Uses the distance formula (Distance = Speed * Time)", "Calculates the final length correctly as 150 meters"]
      },
      {
        id: 2,
      question: "A system backup task can be completed by Server A in 20 minutes and by Server B in 30 minutes. If both servers work in parallel on the load, how long will it take to complete?",
      follow_up: "If Server A breaks down after 5 minutes of combined execution, how much longer does Server B take to finish?",
      expected_points: ["Calculates individual work rates per minute (1/20 and 1/30)", "Sums the mutual rates to get the joint processing rate (1/12)", "Calculates the total time as 12 minutes correctly"]
      },
      {
        id: 3,
      question: "How many unique arrangements can be made from the letters of the word 'EVALUATE'?",
      follow_up: "How many of these arrangements start and end with a vowel?",
      expected_points: ["Identifies total character count as 8", "Identifies duplicate characters (E repeats 2 times, A repeats 2 times)", "Applies formula 8! / (2! * 2!) to arrive at 10,080 permutations"]
      },
      {
        id: 4,
      question: "An investment model doubles its principal amount in 5 years under compound interest. In how many years will it grow to 8 times the initial principal?",
      follow_up: "What is the equivalent annual interest rate percentage approximation?",
      expected_points: ["Identifies that the principal becomes 2P in 5 years", "Recognizes that the factor of growth is exponential (2^3 = 8)", "Calculates target timeline as 3 * 5 = 15 years correctly"]
      },
      {
        id: 5,
      question: "Determine the pattern and select the odd one out of this logical sequence: 3, 5, 11, 14, 17, 21. Why is it the odd one?",
      follow_up: "If you had to formulate the mathematical sequence rule, what would it be?",
      expected_points: ["Examines numbers for prime attributes, odd properties, or differences", "Identifies 14 is the only even number or 21 is a composite", "Defines the clear logical exclusion rationale with confidence"]
      },
      {
        id: 6,
      question: "A laptop is sold at a 20% net profit. If both its purchase cost and sale price are reduced by Rs. 100, the profit percentage increases by 4%. What was the original cost price?",
      follow_up: "How would you write a simple algebraic equation to solve this programmatically?",
      expected_points: ["Sets up the initial Cost Price (CP) and Selling Price (1.20 CP)", "Constructs the new transaction equation: (1.20 CP - 100) = 1.24 * (CP - 100)", "Solves correctly to find the original Cost Price as Rs. 600"]
      },
      {
        id: 7,
      question: "If 12 skilled developers or 18 standard interns can construct a portal in 14 days, how many days will 8 developers and 16 interns require to construct it?",
      follow_up: "Which resource is more cost-effective if a developer costs twice as much as an intern?",
      expected_points: ["Establishes worker equivalency (12 Developer = 18 Intern, so 1 Dev = 1.5 Intern)", "Converts the query target into a single unit (8 Dev + 16 Intern = 12 + 16 = 28 Interns)", "Uses inverse ratio logic to calculate the solution as 9 days"]
      },
      {
        id: 8,
      question: "At exactly 4:15, what is the precise angle between the hour needle and the minute needle of an analog clock?",
      follow_up: "What is the angle 15 minutes later at 4:30?",
      expected_points: ["Uses angle formula: |30H - 5.5M| where H=4 and M=15", "Calculates base angles: Hour has moved 120 + 7.5 = 127.5 degrees", "Deducts 90 degrees of the minute hand to reach 37.5 degrees precisely"]
      }
      ];
  } else if (norm.includes("tech")) {
    return [
      {
        id: 1,
      question: `Explain the fundamental differences between Monolithic and microservices architectures. How do they apply to a system engineered for ${company}?`,
      follow_up: "Under what specific traffic limits would a monolithic design be superior?",
      expected_points: ["Defines scalability boundaries, failure isolation, and deployment modularity", "Mentions database per service vs shared persistent layer", "Discusses network latency overhead and service communication protocols"]
      },
      {
        id: 2,
      question: "How does the virtual DOM optimize UI rendering cycles in modern frameworks? Compare it with direct DOM manipulation.",
      follow_up: "What is React's reconciliation algorithm, and what is its Big-O time complexity?",
      expected_points: ["Explains batching of updates and calculating state change diffs", "Describes standard browser layout/paint pipeline bottlenecks", "Discusses why direct DOM updates are expensive on complex layers"]
      },
      {
        id: 3,
      question: "What strategies, indexes, and queries do you employ to troubleshoot a slow database scan in high-scale transactions?",
      follow_up: "When does a database engine ignore an index and opt for a full table scan?",
      expected_points: ["Mentions analyzing plan queries via EXPLAIN/ANALYZE statements", "Details B-Tree index lookups, composite indexes, and covering indexes", "Covers query restructuring, removing wildcards, or partitioning big tables"]
      },
      {
        id: 4,
      question: "What constitutes a memory leak in a garbage-collected language or runtime? How do you isolate and fix it?",
      follow_up: "Can you name one common source of leaks in client-side state engines?",
      expected_points: ["Defines unreferenced object preservation due to persistent pointers", "Points out forgotten timers, global scopes, or event listener scopes", "Discusses Chrome DevTools heap snapshotting as a diagnostic tool"]
      },
      {
        id: 5,
      question: `How would you architect a rate limiting engine to secure public API routes (like our chatbot)? What algorithm would you select?`,
      follow_up: "How do you scale this rate limiter across geographically distributed regions?",
      expected_points: ["Compares Token Bucket, Leaky Bucket, and Sliding Window Log algorithms", "Introduces Redis-based atomic counters or middleware token storage", "Details standard HTTP headers like RateLimit-Limit and RateLimit-Remaining"]
      },
      {
        id: 6,
      question: "Explain the absolute functional difference between Synchronous, Asynchronous, Parallel, and Concurrent execution paradigms.",
      follow_up: "How does Node.js's Event Loop achieve concurrency despite being single-threaded?",
      expected_points: ["Defines synchronous blocking, asynchronous non-blocking, and thread assignment", "Explains CPU-bound parallel processing vs I/O-bound concurrent scheduling", "Describes the call stack, APIs, callback queue, and tick operations"]
      },
      {
        id: 7,
      question: "What is Cross-Origin Resource Sharing (CORS)? Why is it enforced, and how do you resolve its common console exceptions?",
      follow_up: "What is a CORS preflight request, and what HTTP method does it use?",
      expected_points: ["Explains the Same-Origin Policy security restriction in browsers", "Details how the server responds with Access-Control-Allow-Origin headers", "Describes OPTIONS preflight checks and correct server security configuration"]
      },
      {
        id: 8,
      question: `How do you decide between NoSQL and SQL databases when designing a system with technologies like ${skills}?`,
      follow_up: "Under what conditions would you integrate both into a polyglot persistence design?",
      expected_points: ["Compares strict relational schemas and ACID guarantees with flexible document stores", "Analyzes read-heavy horizontal scale benefits of key-value databases", "Contrasts join operations in relational tables with normalized nested schemas"]
      }
      ];
  } else if (norm.includes("project")) {
    return [
      {
        id: 1,
      question: `Please provide a walkthrough of the technical architecture of your primary project. Focus on the data flow and technology stack used.`,
      follow_up: "What was the most challenging technical constraint you discovered in your initial architecture?",
      expected_points: ["Summarizes frontend, server and storage tiers accurately", "Explains key routing, API mechanisms, and state logic", "Defines boundaries between client-side operations and server payloads"]
      },
      {
        id: 2,
      question: "What was the single most challenging performance roadblock in your project, and how did you resolve it?",
      follow_up: "If you had access to cloud profiling tools, how would you have approached it?",
      expected_points: ["Identifies a specific bottleneck (e.g. infinite loop, large assets, query scan)", "Details empirical testing, profiling, or debugging steps", "Explains the tangible outcome metric of the optimization"]
      },
      {
        id: 3,
      question: "If your project's active user count increased to 100,000 concurrent updates tomorrow, what components of the system would break first?",
      follow_up: "How would you implement caching or load balancing to buy time before scaling?",
      expected_points: ["Addresses scalability weak points (e.g. database connection pools, memory limits)", "Suggests mitigations like horizontal replication, database shards, or caching", "Estimates request limits and infrastructure bounds realistically"]
      },
      {
        id: 4,
      question: "How did you manage database schemas, relationships, and persistence layers in this project? What drove that design choice?",
      follow_up: "Explain how you handle data migration in production when updates require database schema modifications.",
      expected_points: ["Justifies relational schema vs unstructured collections", "Details data integrity preservation, indexing, or transaction states", "Explains CRUD query patterns and persistence model optimization"]
      },
      {
        id: 5,
      question: "How did you evaluate and secure the integrations with third-party APIs or external SDKs inside your project?",
      follow_up: "How would you prevent a failure inside a third-party payment gateway from taking down your entire app?",
      expected_points: ["Mentions API secret hiding in environment variables", "Details error handling, fallback models, and circuit breaker patterns", "Discusses payload validation and webhook verification techniques"]
      },
      {
        id: 6,
      question: "Detail the strategies used to optimize client bundle size, initial load latency, and Lighthouse audit metrics in your app.",
      follow_up: "What is code splitting, and how does it effect the main JavaScript bundle?",
      expected_points: ["Mentions code splitting, lazy loading of routes/media, and minification", "Explains cache headers, CDN asset delivery, or compression algorithms", "Cites actual visual render speeds like LCP (Largest Contentful Paint) optimizations"]
      },
      {
        id: 7,
      question: "If you had to host and run this project with a strict budget of $10 per month, what hosting, platform, and tier architecture would you swap in?",
      follow_up: "How would you handle analytics logging and scheduled crons within this constrained budget?",
      expected_points: ["Proposes serverless, static-hosting portals (Vercel, Netlify, Cloudflare Pages)", "Utilizes free Firestore/Supabase tier bounds or Docker containers in free tiers", "Balances scale demands with zero-cost compute constraints"]
      },
      {
        id: 8,
      question: "What is the single feature inside this project that you are most proud of? What was the creative spark behind its codebase implementation?",
      follow_up: "If you had infinite dev cycles, how would you make this feature incredibly superior?",
      expected_points: ["Highlights a proprietary algorithm, custom state machine, or design triumph", "Shows true builder passion, creativity, and clean code hygiene", "Explains why it stands out compared to vanilla templates"]
      }
      ];
  } else { // HR & Behavioral Round
    return [
      {
        id: 1,
      question: "Tell us about a time when you were working on a critical group assignment and a teammate suddenly failed to deliver their part. How did you react?",
      follow_up: "If you had to grade their contribution, would you have reported them to the professor?",
      expected_points: ["Demonstrates proactive ownership, teamwork, and task division", "Steps in constructively to learn their status before pointing blame", "Employs open communication to save the deadline without burning bridges"]
      },
      {
        id: 2,
      question: `Where do you envision your technical expertise and soft leadership skills in the next 5 years? How does ${company} fit in?`,
      follow_up: "If you are offered a path into management next year, would you accept or stick to dev?",
      expected_points: ["Expresses clear drive for continuous skill growth (e.g. system design, staff/principal path)", "Avoids generic answers, linking progression targets to the role profile", "Emphasizes longevity and learning landmarks within the organization"]
      },
      {
        id: 3,
      question: `What makes you uniquely alignment with the core values and engineering culture of our target team here at ${company}?`,
      follow_up: "Which of our corporate core values resonates with you least, and why?",
      expected_points: ["Articulates deep, unprompted alignment with public company initiatives/engineering", "Mentions specific products, blogs, or tech breakthroughs of the company", "Connects values with personal work ethics (e.g. ownership, transparency)"]
      },
      {
        id: 4,
      question: `Why should we select you for this ${role} position over candidates with identical education backgrounds and credentials?`,
      follow_up: "If we reject you today, what is the first thing you will do to improve your skills?",
      expected_points: ["Promotes custom practical competencies, side projects, and continuous learning", "Shows exceptional motivation, passion for systems engineering, and grit", "Speaks with humility and professional confidence without disparaging peers"]
      },
      {
        id: 5,
      question: "Can you describe your single biggest academic or professional failure? What lessons did you salvage from it?",
      follow_up: "Do you believe this failure could have been avoided with better communication?",
      expected_points: ["Takes full, unreserved responsibility for a real setback (no false strengths like 'I work too hard')", "Explains the systemic takeaway or new habit built because of the mistake", "Demonstrates resilience and self-awareness through retrospection"]
      },
      {
        id: 6,
      question: "How do you maintain a healthy work-life integration and prevent burnout under high-stress corporate sprints?",
      follow_up: "What is your tell-tale sign that you are burning out, and how do you reset?",
      expected_points: ["Employs systematic boundaries, timetables, and offline hobbies", "Communicates active workload overloads early and transparently with managers", "Focuses on steady, high-quality consistency over chaotic, exhausted bursts"]
      },
      {
        id: 7,
      question: "If your engineering lead adamantly demands you deploy a critical update with a known potential security vulnerability to meet a sales milestone, how do you handle it?",
      follow_up: "If they claim they will take full responsibility for any breaches, would you proceed?",
      expected_points: ["Prioritizes client safety, codebase security, and ethical standards", "Documents and highlights technical risks clearly and offers speed-up mitigations", "Suggests a compromise like feature-flag toggling or secure staged rollouts"]
      },
      {
        id: 8,
      question: "What are your salary expectations for this position? Are you completely comfortable with working directly from our local office?",
      follow_up: "If we offer you 15% lower than your target but include rich learning mentorship, would you join?",
      expected_points: ["Drives discussion to industry benchmarks honestly and professionally", "Shares excitement and accommodation details for central office location", "Keeps focus on career growth, mentorship, and high-impact placement potential"]
      }
      ];
  }
}
