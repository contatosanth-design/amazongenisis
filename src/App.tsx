/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { motion, AnimatePresence, useMotionValue, useSpring } from 'motion/react';
import { 
  Heart, 
  Zap, 
  Eye, 
  MapPin, 
  ChevronRight, 
  RotateCcw, 
  ShieldAlert,
  Skull,
  Waves,
  Trees,
  Search,
  BookOpen,
  Info,
  Crosshair, 
  Glasses,
  Smartphone,
  Maximize,
  Volume2,
  VolumeX,
  Play,
  MousePointer2
} from 'lucide-react';
import { getSurvivalTip, getBestiaryEntry } from './lib/gemini';

// --- Types ---

type SceneId = 
  | 'intro' 
  | 'discovery' 
  | 'noise' 
  | 'encounter' 
  | 'chase_start' 
  | 'chase_danger' 
  | 'river_bank' 
  | 'ending'
  | 'death';

interface Scene {
  id: SceneId;
  title: string;
  description: string;
  image: string;
  choices: Choice[];
  bestiaryTarget?: string;
}

interface Choice {
  text: string;
  nextScene: SceneId;
  impact?: {
    health?: number;
    stamina?: number;
    tension?: number;
    arrows?: number;
  };
}

interface GameState {
  health: number;
  stamina: number;
  tension: number;
  arrows: number;
  sceneId: SceneId;
  history: SceneId[];
}

// --- Constants ---

const INITIAL_STATE: GameState = {
  health: 90,
  stamina: 70,
  tension: 30,
  arrows: 5,
  sceneId: 'intro',
  history: [],
};

const SCENES: Record<SceneId, Scene> = {
  intro: {
    id: 'intro',
    title: 'Amazônia, 2046',
    description: 'A selva biológica reclama o mundo. Seus óculos táticos filtram a luz forte entre as copas. O arco está firme em sua mão, mas a umidade pesada dificulta sua respiração.',
    image: 'https://picsum.photos/seed/amazon-survivor-glasses/1920/1080',
    choices: [
      { text: 'Ajustar óculos e avançar', nextScene: 'discovery', impact: { stamina: -5, tension: 5 } },
      { text: 'Preparar flecha e observar', nextScene: 'discovery', impact: { tension: 15 } }
    ]
  },
  discovery: {
    id: 'discovery',
    title: 'Relíquias de Guerra',
    description: 'Um drone militar, coberto de hera mutante. Seus sensores identificam radiação residual. O local parece perfeitamente camuflado, exceto por um brilho metálico.',
    image: 'https://picsum.photos/seed/ruined-drone-forest/1920/1080',
    choices: [
      { text: 'Saquear restos', nextScene: 'noise', impact: { tension: 25, arrows: 2 } },
      { text: 'Ignorar e mover-se rápido', nextScene: 'noise', impact: { stamina: -15 } }
    ]
  },
  noise: {
    id: 'noise',
    title: 'O Estalo Humidificado',
    description: 'Um som de galho quebrando. O software dos seus óculos tenta isolar o ruído. Algo grande está se movendo à esquerda.',
    image: 'https://picsum.photos/seed/eyes-in-leaves/1920/1080',
    choices: [
      { text: 'Apontar o arco para as sombras', nextScene: 'encounter', impact: { tension: 10 } },
      { text: 'Correr antes que revele sua posição', nextScene: 'chase_start', impact: { stamina: -20, tension: 30 } }
    ]
  },
  encounter: {
    id: 'encounter',
    title: 'A fera dos olhos âmbar',
    description: 'A Onça Mutante emerge. Seus óculos marcam o alvo. As feridas de radiação dela pulsam em um verde radioativo. Ela é a morte silenciosa.',
    image: 'https://picsum.photos/seed/mutant-panther-eyes/1920/1080',
    bestiaryTarget: 'Jaguar Mutante de Radiação',
    choices: [
      { text: 'Disparar flecha e fugir', nextScene: 'chase_start', impact: { arrows: -1, stamina: -25, tension: 20 } },
      { text: 'Tentar intimidação', nextScene: 'death', impact: { health: -100 } }
    ]
  },
  chase_start: {
    id: 'chase_start',
    title: 'Corrida Tática',
    description: 'Pancadas de chuva começam. Seus óculos ficam molhados. Você corre como nunca, o arco batendo contra o seu peito enquanto você salta raízes.',
    image: 'https://picsum.photos/seed/pov-running-jungle/1920/1080',
    choices: [
      { text: 'Salto sobre o barranco', nextScene: 'chase_danger', impact: { stamina: -20, tension: 15 } },
      { text: 'Atalhar pelo riacho', nextScene: 'chase_danger', impact: { stamina: -25, health: -5 } }
    ]
  },
  chase_danger: {
    id: 'chase_danger',
    title: 'Instinto de Presa',
    description: 'Gritos mutantes acima. O radar tático indica ameaças múltiplas. A adrenalina mascara a dor nas pernas enquanto a selva se fecha ao seu redor.',
    image: 'https://picsum.photos/seed/nightmare-biomass/1920/1080',
    bestiaryTarget: 'Aulladores Biossintéticos',
    choices: [
      { text: 'Rumo ao clarão de luz (Rio)', nextScene: 'river_bank', impact: { stamina: -40, tension: 20 } },
      { text: 'Entrar na caverna escura', nextScene: 'death', impact: { health: -100 } }
    ]
  },
  river_bank: {
    id: 'river_bank',
    title: 'O Rio da Rendição',
    description: 'A clareira. O rio brilha sob o sol baixo, filtrado por uma névoa dourada. Você cai de joelhos na margem, seus pulmões queimando sob a armadura de couro e folhas.',
    image: 'https://picsum.photos/seed/golden-amazon-river/1920/1080',
    choices: [
      { text: 'Guardar o arco e observar', nextScene: 'ending', impact: { tension: -20 } }
    ]
  },
  ending: {
    id: 'ending',
    title: 'Extinção Adiada',
    description: 'A fera para. Através de suas lentes riscadas, você a vê recuar. O ciclo térmico dos seus óculos volta ao normal. Você sobreviveu a mais um dia no Gênesis.',
    image: 'https://picsum.photos/seed/amazon-morning-mist/1920/1080',
    choices: [
      { text: 'Renovar Simulador', nextScene: 'intro' }
    ]
  },
  death: {
    id: 'death',
    title: 'Sinal Perdido',
    description: 'Seus óculos entram em modo de erro. A biometria para. A Floresta Amazônica nunca para de se alimentar.',
    image: 'https://picsum.photos/seed/glitch-forest-dark/1920/1080',
    choices: [
      { text: 'Reinicializar Protocolo', nextScene: 'intro' }
    ]
  }
};

// --- Components ---

const StatBar = ({ label, value, icon: Icon, color }: { label: string, value: number, icon: any, color: string }) => (
  <div className="flex flex-col gap-0.5 w-full">
    <div className="flex justify-between items-center text-[8px] md:text-[10px] uppercase tracking-widest font-mono text-white/50">
      <div className="flex items-center gap-1">
        <Icon size={10} className={color} />
        <span className="hidden md:inline">{label}</span>
      </div>
      <span>{Math.max(0, Math.min(100, value))}%</span>
    </div>
    <div className="h-1 bg-white/10 rounded-full overflow-hidden">
      <motion.div 
        initial={{ width: 0 }}
        animate={{ width: `${Math.max(0, Math.min(100, value))}%` }}
        className={`h-full ${color.replace('text-', 'bg-')}`}
      />
    </div>
  </div>
);

const FirstPersonBow = ({ tiltX, tiltY, isWalking }: { tiltX: any, tiltY: any, isWalking: boolean }) => {
  // Use props directly or simplify
  return (
    <motion.div 
      className="fixed bottom-0 left-1/2 -translate-x-1/2 z-[45] pointer-events-none w-[600px] h-[400px]"
      style={{ x: tiltX, y: tiltY }}
    >
      <motion.div
        animate={isWalking ? {
          y: [0, -10, 0],
          x: [0, 5, 0],
          rotate: [0, 1, 0]
        } : {}}
        transition={{ duration: 0.6, repeat: Infinity, ease: "easeInOut" }}
        className="relative w-full h-full"
      >
        {/* Hand Shadow/Shape */}
        <div className="absolute bottom-0 right-[15%] w-32 h-64 bg-black/40 blur-3xl opacity-50 rotate-[-20deg]" />
        
        {/* Bow SVG (First Person) */}
        <svg viewBox="0 0 400 400" className="w-full h-full drop-shadow-[0_20px_50px_rgba(0,0,0,1)]">
          <defs>
            <linearGradient id="bowGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1a1c18" />
              <stop offset="50%" stopColor="#2c3029" />
              <stop offset="100%" stopColor="#1a1c18" />
            </linearGradient>
            <filter id="glow">
              <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
              <feMerge>
                <feMergeNode in="coloredBlur"/>
                <feMergeNode in="SourceGraphic"/>
              </feMerge>
            </filter>
          </defs>
          
          {/* Bow Limb (Right side POV) */}
          <path 
            d="M 300 400 Q 350 200 300 0" 
            stroke="url(#bowGrad)" 
            strokeWidth="15" 
            fill="none" 
            strokeLinecap="round"
          />
          {/* Tactical details */}
          <rect x="330" y="150" width="10" height="40" fill="#333" rx="2" />
          <circle cx="335" cy="170" r="2" fill="#ff4400" filter="url(#glow)" className="animate-pulse" />
          
          {/* Bow String */}
          <line x1="300" y1="0" x2="300" y2="400" stroke="rgba(255,255,255,0.4)" strokeWidth="1" />
          
          {/* Arrow (Nocked) */}
          <line x1="200" y1="200" x2="400" y2="200" stroke="#444" strokeWidth="4" />
          <path d="M 180 200 L 210 195 L 210 205 Z" fill="#222" />
          
          {/* Glove/Hand detail */}
          <path 
            d="M 280 400 Q 300 320 350 350" 
            fill="#111" 
            stroke="#222" 
            strokeWidth="2"
          />
        </svg>
      </motion.div>
    </motion.div>
  );
};

const TutorialOverlay = ({ onComplete, isMobile }: { onComplete: () => void, isMobile: boolean }) => {
  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[350] bg-black/95 flex flex-col items-center justify-center p-8 overflow-y-auto"
    >
      <div className="max-w-4xl w-full grid grid-cols-1 md:grid-cols-2 gap-12 py-12">
        <div className="space-y-8">
           <h2 className="text-3xl font-black italic text-orange-500 uppercase tracking-tighter">Guia de Sobrevivência</h2>
           
           <div className="space-y-6">
              <div className="flex gap-4 items-start">
                 <div className="p-3 bg-orange-500/10 rounded-xl border border-orange-500/20">
                    {isMobile ? <Smartphone size={24} className="text-orange-500" /> : <MousePointer2 size={24} className="text-orange-500" />}
                 </div>
                 <div>
                    <h4 className="font-bold uppercase text-xs tracking-widest text-white">1. Movimento POV</h4>
                    <p className="text-[10px] font-mono text-white/50 mt-1">
                      {isMobile 
                        ? 'Gire seu celular para os lados para olhar ao redor. O sistema LENS_OS rastreia seu movimento.' 
                        : 'Mova o mouse para os lados para olhar ao redor da selva e explorar o ambiente.'}
                    </p>
                 </div>
              </div>

              <div className="flex gap-4 items-start">
                 <div className="p-3 bg-orange-500/10 rounded-xl border border-orange-500/20">
                    <Maximize size={24} className="text-orange-500" />
                 </div>
                 <div>
                    <h4 className="font-bold uppercase text-xs tracking-widest text-white">2. Modo Imersivo</h4>
                    <p className="text-[10px] font-mono text-white/50 mt-1">Clique no ícone de "Expandir" no topo para jogar em tela cheia e remover distrações do navegador.</p>
                 </div>
              </div>

              <div className="flex gap-4 items-start">
                 <div className="p-3 bg-orange-500/10 rounded-xl border border-orange-500/20">
                    <ChevronRight size={24} className="text-orange-500" />
                 </div>
                 <div>
                    <h4 className="font-bold uppercase text-xs tracking-widest text-white">3. Escolhas Táticas</h4>
                    <p className="text-[10px] font-mono text-white/50 mt-1">
                       {isMobile 
                         ? 'Clique nos botões à direita para decidir seu próximo passo.' 
                         : 'Clique nos botões à direita ou use as teclas [2] e [3] no teclado.'}
                       {" "}Cuidado: cada escolha afeta sua Vida e Fôlego.
                    </p>
                 </div>
              </div>
           </div>
        </div>

        <div className="flex flex-col items-center justify-center p-8 border border-white/5 bg-white/5 rounded-3xl relative overflow-hidden">
           {/* Visual Guide Animation */}
           <div className="relative w-48 h-24 border-2 border-white/10 rounded-xl flex items-center justify-center mb-8">
              <motion.div
                animate={{ rotateY: [-20, 20, -20], rotateX: [-10, 10, -10] }}
                transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                className="w-32 h-16 bg-orange-500/20 border border-orange-500/50 rounded-lg flex items-center justify-center p-2"
              >
                <div className="w-full h-full border border-orange-500/20 rounded flex items-center justify-center">
                   <Crosshair size={12} className="text-orange-500 opacity-50" />
                </div>
              </motion.div>
              <div className="absolute -bottom-6 text-[8px] font-mono text-orange-500 animate-pulse">MOVE DEVICE TO LOOK</div>
           </div>

           <button 
             onClick={onComplete}
             className="w-full py-4 bg-orange-500 text-black font-black uppercase text-xs tracking-[0.3em] rounded-xl hover:bg-white transition-all shadow-[0_0_30px_rgba(249,115,22,0.3)]"
           >
             ENTRAR NO GÊNESIS
           </button>
        </div>
      </div>
    </motion.div>
  );
};

export default function App() {
  const [state, setState] = useState<GameState>(INITIAL_STATE);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [tip, setTip] = useState<string>("");
  const [bestiary, setBestiary] = useState<{ [key: string]: string }>({});
  const [isBestiaryOpen, setIsBestiaryOpen] = useState(false);
  const [isWalking, setIsWalking] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showSplash, setShowSplash] = useState(true);
  const [showTutorial, setShowTutorial] = useState(false);
  const [isMusicMuted, setIsMusicMuted] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  
  // Motion values for tilt effect - lower stiffness for smoother look
  const tiltX = useSpring(0, { stiffness: 40, damping: 15 });
  const tiltY = useSpring(0, { stiffness: 40, damping: 15 });
  const [hasGyroAccess, setHasGyroAccess] = useState(false);
  const [isLandscape, setIsLandscape] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  const currentScene = useMemo(() => SCENES[state.sceneId], [state.sceneId]);

  // Handle Orientation and Device Type
  useEffect(() => {
    const handleResize = () => {
      const mobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
      setIsMobile(mobile);
      // On desktop, we consider it "landscape" if the window is wide enough or just always true
      setIsLandscape(mobile ? window.innerWidth > window.innerHeight : true);
    };
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Handle Gyroscope and Mouse Movement
  const requestGyro = async () => {
    // @ts-ignore - iOS permission flow
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      try {
        // @ts-ignore
        const permission = await DeviceOrientationEvent.requestPermission();
        if (permission === 'granted') {
          setHasGyroAccess(true);
        }
      } catch (e) {
        console.error(e);
      }
    } else {
      // Android fallback
      setHasGyroAccess(true);
    }
  };

  useEffect(() => {
    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (!hasGyroAccess) return;
      if (e.gamma !== null && e.beta !== null) {
        tiltX.set(e.gamma / 3); 
        tiltY.set((e.beta - 45) / 3);
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (isMobile) return; // Prioritize gyro on mobile
      const x = (e.clientX / window.innerWidth - 0.5) * 20;
      const y = (e.clientY / window.innerHeight - 0.5) * 20;
      tiltX.set(x);
      tiltY.set(y);
    };

    if (hasGyroAccess) {
      window.addEventListener('deviceorientation', handleOrientation);
    }
    if (!isMobile) {
      window.addEventListener('mousemove', handleMouseMove);
    }
    
    return () => {
      window.removeEventListener('deviceorientation', handleOrientation);
      window.removeEventListener('mousemove', handleMouseMove);
    };
  }, [hasGyroAccess, tiltX, tiltY, isMobile]);

  // Load Tip and Bestiary entry
  useEffect(() => {
    async function loadAI() {
      const context = `POV Primeira Pessoa na Amazônia. Sobrevivente caminhando. Cena: ${currentScene.title}. Descrição: ${currentScene.description}`;
      const newTip = await getSurvivalTip(context);
      setTip(newTip);

      if (currentScene.bestiaryTarget && !bestiary[currentScene.bestiaryTarget]) {
        const entry = await getBestiaryEntry(currentScene.bestiaryTarget);
        if (entry) {
          setBestiary(prev => ({ ...prev, [currentScene.bestiaryTarget!]: entry }));
        }
      }
    }
    loadAI();
    
    // Stop walking feel in static ending/death or during choices sometimes
    setIsWalking(!['ending', 'death'].includes(state.sceneId));

  }, [state.sceneId, currentScene]);

  const handleChoice = useCallback((choice: Choice) => {
    setIsTransitioning(true);
    setIsWalking(false);

    setTimeout(() => {
      setState(prev => {
        // If restarting, return INITIAL_STATE directly
        if (choice.nextScene === 'intro') {
          return INITIAL_STATE;
        }

        const nextHealth = prev.health + (choice.impact?.health || 0);
        const nextStamina = prev.stamina + (choice.impact?.stamina || 0);
        const nextTension = prev.tension + (choice.impact?.tension || 0);
        const nextArrows = prev.arrows + (choice.impact?.arrows || 0);

        let nextSceneId = choice.nextScene;
        // Game Over logic
        if (nextHealth <= 0 || nextStamina < -40) {
          nextSceneId = 'death';
        }

        return {
          ...prev,
          health: Math.min(100, Math.max(0, nextHealth)),
          stamina: Math.min(100, Math.max(-50, nextStamina)),
          tension: Math.min(100, Math.max(0, nextTension)),
          arrows: Math.max(0, nextArrows),
          sceneId: nextSceneId,
          history: [...prev.history, prev.sceneId]
        };
      });
      setIsTransitioning(false);
      setIsWalking(!['ending', 'death'].includes(choice.nextScene));
    }, 800);
  }, []);

  // Handle Keyboard for Desktop
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (showSplash || showTutorial || isTransitioning) return;
      if (e.key === '2' && currentScene.choices[0]) handleChoice(currentScene.choices[0]);
      if (e.key === '3' && currentScene.choices[1]) handleChoice(currentScene.choices[1]);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showSplash, showTutorial, isTransitioning, currentScene, handleChoice]);

  const resetGame = () => setState(INITIAL_STATE);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch((e) => {
        console.error(`Error attempting to enable full-screen mode: ${e.message}`);
      });
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
        setIsFullscreen(false);
      }
    }
  };

  useEffect(() => {
    const handleFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  return (
    <div className="min-h-screen bg-black text-white font-sans selection:bg-orange-500/30 overflow-hidden flex flex-col relative">
      
      {/* AMBIENTE E DESLOCAMENTO */}
      <audio 
        autoPlay 
        loop 
        muted={isMusicMuted} 
        id="bg-ambience"
        volume={0.4}
      >
        <source src="https://cdn.pixabay.com/audio/2021/11/25/audio_27318ec723.mp3" type="audio/mpeg" />
      </audio>

      {/* FOOTSTEPS / MOVIMENTAÇÃO */}
      <audio 
        autoPlay 
        loop 
        muted={isMusicMuted || !isWalking} 
        id="footsteps"
        volume={0.3}
      >
        <source src="https://cdn.pixabay.com/audio/2022/03/15/audio_6a3d6f03d5.mp3" type="audio/mpeg" />
      </audio>

      {/* BACKGROUND MUSIC */}
      <audio 
        ref={audioRef}
        autoPlay 
        loop 
        muted={isMusicMuted} 
        id="bg-music"
        onEnded={(e) => {
          // Robust loop fallback for desktop browsers
          const target = e.currentTarget;
          target.currentTime = 0;
          target.play().catch(err => console.log("Loop play failed", err));
        }}
      >
        <source src="https://cdn.pixabay.com/audio/2022/03/10/audio_c369da979a.mp3" type="audio/mpeg" />
      </audio>

      {/* SPLASH SCREEN INTRO */}
      <AnimatePresence>
        {showSplash && (
          <motion.div 
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[300] bg-black flex flex-col items-center justify-center p-8 text-center"
          >
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 2 }}
              className="space-y-6"
            >
              <div className="flex flex-col items-center">
                 <div className="flex items-center gap-2 mb-2">
                    <Glasses size={24} className="text-orange-500" />
                    <span className="text-[10px] text-orange-500 font-mono tracking-[0.5em] font-bold">LENS_OS SYSTEM</span>
                 </div>
                 <h1 className="text-5xl md:text-8xl font-black italic tracking-tighter text-white drop-shadow-[0_0_30px_rgba(255,255,255,0.2)]">
                   AMAZON <span className="text-orange-500">GENESIS</span>
                 </h1>
                 <p className="text-xs md:text-sm font-mono text-white/40 tracking-[0.8em] uppercase mt-2">
                    Sobrevivência Pós-Guerra Biológica
                 </p>
              </div>

              <motion.div 
                animate={{ opacity: [0.2, 0.8, 0.2] }}
                transition={{ duration: 2, repeat: Infinity }}
                className="pt-12"
              >
                <button 
                  onClick={() => {
                    // Trigger all audios on user interaction
                    audioRef.current?.play().catch(e => console.log("Music play blocked", e));
                    
                    const amb = document.getElementById('bg-ambience') as HTMLAudioElement;
                    const fts = document.getElementById('footsteps') as HTMLAudioElement;
                    amb?.play().catch(e => console.log("Ambience block", e));
                    fts?.play().catch(e => console.log("Footsteps block", e));

                    setShowSplash(false);
                    setShowTutorial(true);
                  }}
                  className="px-12 py-4 border border-orange-500 text-orange-500 font-mono text-xs uppercase tracking-[0.5em] hover:bg-orange-500 hover:text-black transition-all rounded-full"
                >
                  INICIAR PROTOCOLO
                </button>
              </motion.div>

              <div className="fixed bottom-12 left-1/2 -translate-x-1/2 flex items-center gap-8 text-white/20 font-mono text-[8px] uppercase tracking-widest">
                 <span>Duração aprox: 15 min</span>
                 <span>Versão: Alpha 0.6.0</span>
                 <span>Inspirado em fatos fictícios</span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* TUTORIAL OVERLAY */}
      <AnimatePresence>
        {showTutorial && <TutorialOverlay onComplete={() => setShowTutorial(false)} isMobile={isMobile} />}
      </AnimatePresence>
      {/* LANDSCAPE ENFORCER */}
      {!isLandscape && (
        <div className="fixed inset-0 z-[200] bg-black flex flex-col items-center justify-center p-12 text-center space-y-6">
          <Smartphone size={64} className="text-orange-500 animate-bounce" />
          <h2 className="text-2xl font-black uppercase tracking-tighter text-white">Gire o dispositivo</h2>
          <p className="text-white/60 font-mono text-xs max-w-xs">
            Amazon Genesis requer modo paisagem para visualização em primeira pessoa.
          </p>
          <div className="pt-8 border-t border-white/10 w-full max-w-[200px]">
            <button onClick={() => setIsLandscape(true)} className="text-[10px] text-orange-500/50 uppercase tracking-widest hover:text-orange-500">
               [ Forçar visualização ]
            </button>
          </div>
        </div>
      )}

      {/* 1st PERSON ARMS & BOW */}
      {!isTransitioning && <FirstPersonBow tiltX={tiltX} tiltY={tiltY} isWalking={isWalking} />}

      {/* HUD GLASSES EFFECT */}
      <div className="fixed inset-0 z-40 pointer-events-none">
        <div className="absolute top-4 left-4 w-12 h-12 border-t-2 border-l-2 border-orange-500/50 rounded-tl-xl shadow-[0_0_15px_rgba(249,115,22,0.2)]" />
        <div className="absolute top-4 right-4 w-12 h-12 border-t-2 border-r-2 border-orange-500/50 rounded-tr-xl" />
        <div className="absolute bottom-4 left-4 w-12 h-12 border-b-2 border-l-2 border-orange-500/50 rounded-bl-xl shadow-[0_0_15px_rgba(249,115,22,0.2)]" />
        <div className="absolute bottom-4 right-4 w-12 h-12 border-b-2 border-r-2 border-orange-500/50 rounded-br-xl" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,165,0,0.02)_1px,transparent_1px)] bg-[length:100%_2px]" />
      </div>

      {/* Background Cinematic Layer with TILT parallax & VIDEO Support */}
      <div className="absolute inset-0 z-0 scale-110 overflow-hidden">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentScene.image}
            style={{ x: tiltX, y: tiltY }}
            initial={{ opacity: 0 }}
            animate={{ 
              opacity: 1, 
              y: isWalking ? [0, -10, 0] : 0, 
              rotate: state.sceneId.includes('chase') ? [0, -1, 1, 0] : 0
            }}
            transition={{ 
              opacity: { duration: 1 },
              y: { duration: 0.6, repeat: Infinity, ease: "easeInOut" },
              rotate: { duration: 0.2, repeat: Infinity }
            }}
            className="w-full h-full relative"
          >
            {/* Placeholder for WALKING VIDEO - Mixkit Forest Path */}
            {isWalking && state.sceneId !== 'ending' ? (
              <video 
                autoPlay muted loop playsInline 
                className="w-full h-full object-cover brightness-[0.3]"
              >
                <source src="https://assets.mixkit.co/videos/preview/mixkit-walking-on-a-forest-path-in-spring-4328-large.mp4" type="video/mp4" />
              </video>
            ) : (
              <img 
                src={currentScene.image} 
                alt={currentScene.title}
                className="w-full h-full object-cover brightness-[0.3]"
                referrerPolicy="no-referrer"
              />
            )}
            <div className="absolute inset-0 bg-radial-[circle_at_center,_transparent_20%,_rgba(0,0,0,0.95)_100%]" />
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Top HUD */}
      <header className="relative z-50 p-4 flex justify-between items-start gap-4">
        <div className="flex items-center gap-4">
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5 mb-0.5">
              <Glasses size={12} className="text-orange-500" />
              <span className="text-[8px] text-orange-500 font-mono tracking-[0.2em] font-bold">LENS_OS V.2.06</span>
            </div>
            <h1 className="text-sm md:text-xl font-black tracking-tighter flex items-center gap-1.5 leading-none text-white italic">
              AMAZON GENESIS
            </h1>
          </div>
        </div>

        <div className="flex gap-4 md:gap-8 items-center flex-1 max-w-md justify-end md:justify-center">
          <div className="flex gap-2 min-w-[60px] md:min-w-[100px]">
            <StatBar label="Vida" value={state.health} icon={Heart} color="text-red-600" />
          </div>
          <div className="flex gap-2 min-w-[60px] md:min-w-[100px]">
            <StatBar label="Fôlego" value={state.stamina} icon={Zap} color="text-yellow-500" />
          </div>
        </div>

        <div className="flex items-center gap-2">
           <div className="flex flex-col items-end mr-4">
              <span className="text-[8px] font-mono text-orange-500/50 uppercase tracking-widest">Ameaça</span>
              <span className={state.tension > 60 ? "text-red-500 animate-pulse text-[10px] font-bold" : "text-white/30 text-[10px]"}>
                {state.tension > 60 ? 'ALTA' : 'NOMINAL'}
              </span>
           </div>
          <button onClick={toggleFullscreen} className="p-1.5 border border-white/20 rounded-full hover:bg-white/10 transition-all text-white/50 hover:text-orange-500">
            <Maximize size={12} className={isFullscreen ? "rotate-180" : ""} />
          </button>
          <button onClick={() => setIsBestiaryOpen(true)} className="p-1.5 border border-white/20 rounded-full hover:bg-white/10 transition-all">
            <BookOpen size={12} />
          </button>
        </div>
      </header>

      {/* Main UI Area */}
      <main className="relative z-50 flex-1 flex flex-row items-end p-4 md:p-8 gap-8 overflow-hidden">
        
        {/* Left: Tactical Data */}
        <div className="flex-1 max-w-xl space-y-4 mb-4">
          <AnimatePresence mode="wait">
            <motion.div
              key={state.sceneId}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-4"
            >
              <div className="h-[1px] w-12 bg-orange-500" />
              <h2 className="text-3xl md:text-5xl font-black uppercase tracking-tighter leading-none italic [text-shadow:_0_0_20px_rgba(0,0,0,0.8)]">
                {currentScene.title}
              </h2>
              <p className="text-xs md:text-sm text-white/70 leading-relaxed font-mono max-w-md bg-black/40 backdrop-blur-sm p-3 border-l border-orange-500">
                {currentScene.description}
              </p>
              
              {tip && (
                <div className="flex items-center gap-2 text-orange-400 font-mono text-[9px] uppercase tracking-tighter border-b border-orange-500/20 pb-1 w-fit">
                  <Info size={10} className="animate-pulse" />
                  SUGESTÃO_IA: {tip}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Right: Choice Controls */}
        <div className="w-full max-w-[280px] md:max-w-[320px] flex flex-col gap-2 mb-8 pr-4">
           {!isMobile && (
             <div className="text-[8px] font-mono text-white/20 uppercase tracking-[0.2em] mb-2 pl-2 border-l border-white/5">
                INTERAÇÃO_LENS: SCAN_CHOICES [2, 3]
             </div>
           )}
           <AnimatePresence mode="wait">
             <motion.div 
               key={state.sceneId}
               initial={{ opacity: 0, x: 20 }}
               animate={{ opacity: 1, x: 0 }}
               exit={{ opacity: 0, x: 20 }}
               className="flex flex-col gap-2"
             >
                {currentScene.choices.map((choice, index) => (
                  <motion.button
                    key={index}
                    whileHover={{ x: -10, backgroundColor: "rgba(249, 115, 22, 0.1)" }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => handleChoice(choice)}
                    disabled={isTransitioning}
                    className="group relative h-12 md:h-14 flex items-center justify-between w-full px-4 border border-white/10 bg-black/60 backdrop-blur-md rounded-lg transition-all text-left shadow-[0_0_20px_rgba(0,0,0,0.5)] disabled:opacity-50"
                  >
                    <div className="flex items-center gap-3">
                      {!isMobile && (
                         <span className="w-5 h-5 flex items-center justify-center border border-orange-500/30 rounded text-[8px] font-mono text-orange-500 bg-orange-500/5 group-hover:bg-orange-500 group-hover:text-black transition-all">
                            {index + 2}
                         </span>
                      )}
                      <span className="text-[10px] md:text-xs font-black tracking-widest uppercase font-mono text-orange-500 group-hover:text-white transition-colors">
                         {choice.text}
                      </span>
                    </div>
                    <ChevronRight size={14} className="text-orange-500 group-hover:translate-x-1 transition-transform shrink-0" />
                  </motion.button>
                ))}
             </motion.div>
           </AnimatePresence>
        </div>
      </main>

      {/* Bestiary Modal */}
      <AnimatePresence>
        {isBestiaryOpen && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-2xl flex items-center justify-center p-4"
          >
            <div className="max-w-4xl w-full border border-orange-500/20 p-6 md:p-8 space-y-4 relative bg-black/80 rounded-2xl shadow-[0_0_50px_rgba(249,115,22,0.1)]">
              <div className="flex justify-between items-center border-b border-orange-500/20 pb-3">
                <h3 className="text-xl md:text-2xl font-black uppercase tracking-tighter flex items-center gap-3 italic text-orange-500">
                  DATABASE_AMAZON_WAR
                </h3>
                <button onClick={() => setIsBestiaryOpen(false)} className="text-white/30 hover:text-orange-500 font-mono text-[8px] uppercase tracking-widest border border-white/5 px-3 py-1.5 transition-all">
                  FECHAR // ESC
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 overflow-y-auto max-h-[50vh] pr-2 custom-scrollbar">
                {Object.entries(bestiary).map(([creature, description]) => (
                  <div key={creature} className="p-4 bg-white/5 border border-white/5 rounded-xl hover:bg-orange-500/5 transition-all">
                    <h4 className="text-orange-500 font-black uppercase text-[10px] tracking-widest mb-1">{creature}</h4>
                    <p className="text-white/50 text-[11px] leading-relaxed font-mono">{description}</p>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Footer */}
      <footer className="relative z-50 px-6 py-3 border-t border-white/5 flex justify-between items-center text-[8px] text-white/20 font-mono tracking-[0.3em] uppercase">
        <div className="flex items-center gap-6">
           <span>UNREAL_CORE // STABLE</span>
           <span>AMZ_COORD: 3.01_60.22</span>
        </div>
        <div className="flex items-center gap-4">
           {hasGyroAccess ? (
             <span className="text-green-500 opacity-50">SISTEMA_GIRO_ATIVO</span>
           ) : (
             <button onClick={requestGyro} className="text-orange-500/50 hover:text-orange-500 border border-orange-500/20 px-2 py-0.5 rounded">CALIBRAR_SENSORES</button>
           )}
           <button onClick={resetGame} className="flex items-center gap-1 hover:text-orange-400">
             <RotateCcw size={10} /> REINICIAR
           </button>
           <button onClick={() => setIsMusicMuted(!isMusicMuted)} className="p-1 hover:text-orange-500 transition-colors">
              {isMusicMuted ? <VolumeX size={12} /> : <Volume2 size={12} />}
           </button>
        </div>
      </footer>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 1px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(249, 115, 22, 0.4); }
        @keyframes sway {
          0% { transform: translateY(0); }
          50% { transform: translateY(-5px); }
          100% { transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
