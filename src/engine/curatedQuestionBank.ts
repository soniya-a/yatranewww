// Curated Question Bank for YATRA
// Provides authentic, vetted questions across all 5 interview rounds:
// 1. Group Discussion (GD)
// 2. Aptitude & Logical Reasoning
// 3. Coding / Technical
// 4. HR & Behavioral
// 5. Project & Resume Deep Dive

import type { CanonicalInterviewQuestion } from '../types/interview';

export interface CuratedQuestionDefinition extends Omit<CanonicalInterviewQuestion, 'question_id' | 'company' | 'role'> {
  id: string;
  domain?: string;
}

// ── ROUND 1: GROUP DISCUSSION BANK ──────────────────────────────────────────
export const GROUP_DISCUSSION_BANK: CuratedQuestionDefinition[] = [
  {
    id: 'gd-bank-01',
    domain: 'software',
    canonical_title: 'AI Automation vs Job Creation in the Global Tech Workforce',
    question_text: 'Topic: Generative AI and Automation: Will it create higher-value roles or accelerate entry-level unemployment for engineering graduates? Present structured arguments covering productivity gains, economic shifts, and workforce upskilling.',
    round: 'Group Discussion',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 95,
    time_limit_seconds: 300,
    what_we_look_for: 'Ability to articulate balanced socio-economic trade-offs, structured discourse, active listening, and proposing pragmatic upskilling frameworks.',
    follow_up_hint: 'Moderator: Ask participants to quantify the impact on IT service industries vs product development.',
    discussion_context: 'Rapid adoption of LLMs and autonomous coding assistants across corporate enterprises is reshaping entry-level software hiring.',
    key_perspectives: [
      'Pro-Automation: Boosts developer velocity by 40%, automates boilerplate tasks, shifts human focus to architecture, system design, and security.',
      'Socio-Economic Concern: Shrinking intake of traditional campus freshers in software maintenance, potential widening of skills divide.',
      'Synthesis: Universities and colleges must transition curricula toward AI orchestration, domain systems, and prompt/eval engineering.'
    ],
    expected_points: [
      'Historical parallels with previous industrial revolutions',
      'Distinction between routine code generation and creative architectural reasoning',
      'Continuous education and corporate training policies'
    ]
  },
  {
    id: 'gd-bank-02',
    domain: 'mechanical',
    canonical_title: 'Electric Vehicles vs Hydrogen Fuel Cells for Sustainable Mobility',
    question_text: 'Topic: Electric Vehicles (Lithium-ion Battery Tech) vs Hydrogen Fuel Cells: Which technology represents the more viable long-term solution for decarbonising transportation in developing nations?',
    round: 'Group Discussion',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 92,
    time_limit_seconds: 300,
    what_we_look_for: 'Analytical depth regarding energy density, grid infrastructure, raw material geopolitics, and lifecycle carbon emissions.',
    follow_up_hint: 'Moderator: Probe how supply chain bottlenecks for Lithium and Cobalt impact developing economies.',
    discussion_context: 'Governments worldwide are mandating zero-emission vehicle transitions, prompting intense debate between EV charging grids and green hydrogen distribution.',
    key_perspectives: [
      'EV Strengths: Higher tank-to-wheel efficiency (~80%), established battery gigafactories, urban charging scalability.',
      'EV Weaknesses: Lithium mining ecological toll, battery recycling hazards, extreme strain on local power distribution grids.',
      'Hydrogen Strengths: Faster refueling time (3-5 minutes), higher specific energy density ideal for heavy commercial transport and long-haul shipping.',
      'Hydrogen Bottlenecks: Round-trip efficiency (<35%), lack of cryogenic/pressurised transport infrastructure.'
    ],
    expected_points: [
      'Commercial viability in 2-wheelers/cars vs heavy transport/buses',
      'Grid readiness and renewable energy source mix',
      'Total cost of ownership and lifecycle analysis'
    ]
  },
  {
    id: 'gd-bank-03',
    canonical_title: 'Workplace Flexibility: Remote Work vs Return-to-Office Mandates',
    question_text: 'Topic: Remote & Hybrid Work Models vs Full Return-to-Office Mandates: How do tech enterprises balance individual productivity, mentorship of junior engineers, and spontaneous innovation?',
    round: 'Group Discussion',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Easy',
    relevance_score: 90,
    time_limit_seconds: 300,
    what_we_look_for: 'Balanced perspective on employee well-being versus organizational knowledge transfer, junior onboarding, and company culture.',
    follow_up_hint: 'Moderator: Ask how junior campus hires absorb institutional knowledge without physical co-location.',
    discussion_context: 'Major tech companies (e.g. Amazon, Google, TCS, Infosys) have implemented varying hybrid and 5-day office attendance policies.',
    key_perspectives: [
      'Remote Benefits: Zero commute stress, wider geographical talent pool, documented asynchronous communication, higher individual focus time.',
      'In-Office Benefits: Whiteboard problem-solving, osmotic learning for freshers, stronger social bonding, spontaneous serendipity.',
      'Hybrid Compromise: Fixed collaborative sprint days with flexible deep-work days.'
    ],
    expected_points: [
      'Impact on campus hire mentorship and code review velocity',
      'Real estate costs vs remote tooling subsidies',
      'Retention rates and global talent acquisition'
    ]
  },
  {
    id: 'gd-bank-04',
    domain: 'software',
    canonical_title: 'Cybersecurity & Personal Data Privacy vs National Security',
    question_text: 'Topic: End-to-End Encryption vs Law Enforcement Access: Should tech platforms build backdoor mechanisms for national security, or does this fatally compromise user data privacy?',
    round: 'Group Discussion',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Hard',
    relevance_score: 94,
    time_limit_seconds: 300,
    what_we_look_for: 'Ethical awareness, understanding of cryptographic principles, constitutional privacy rights, and cybersecurity threat vectors.',
    follow_up_hint: 'Moderator: Probe whether a cryptographic backdoor can mathematically remain accessible only to authorized entities.',
    discussion_context: 'Global regulatory battles over WhatsApp, Signal, and Apple device encryption versus government subpoena powers.',
    key_perspectives: [
      'National Security: Preventing organized cybercrime, financial fraud, and terrorism through actionable intelligence.',
      'Cryptographic Reality: Any deliberate backdoor creates an attack surface vulnerable to hostile state actors and cybercriminals.',
      'Consumer Rights: Fundamental right to digital privacy, financial confidentiality, and corporate whistleblowing protection.'
    ],
    expected_points: [
      'Mathematical impossibility of a "secure backdoor"',
      'Role of metadata analysis vs payload decryption',
      'Legal warrants vs mass surveillance'
    ]
  },
  {
    id: 'gd-bank-05',
    canonical_title: 'Central Bank Digital Currencies (CBDCs) and the Future of Cash',
    question_text: 'Topic: Central Bank Digital Currencies (CBDCs) and Real-Time Payment Networks (UPI): Will the complete elimination of physical currency empower consumers or create surveillance capitalism?',
    round: 'Group Discussion',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 91,
    time_limit_seconds: 300,
    what_we_look_for: 'Economic literacy, digital inclusion analysis, financial sovereignty, and awareness of systemic cyber risks.',
    follow_up_hint: 'Moderator: Ask what happens during prolonged power outages or network grid failures in a 100% cashless economy.',
    discussion_context: 'The exponential rise of UPI, digital wallets, and pilot launches of retail CBDCs across India and global central banks.',
    key_perspectives: [
      'Efficiency: Drastic reduction in cash printing and distribution costs, instant cross-border settlement, eradication of counterfeit currency.',
      'Financial Inclusion: Direct benefit transfers without leakage, credit rating accessibility for unbanked micro-merchants.',
      'Vulnerabilities: Algorithmic surveillance of citizen expenditures, lack of offline redundancy, financial exclusion of rural and elderly demographics.'
    ],
    expected_points: [
      'Offline payment protocols and resilience',
      'Programmable money implications (conditional welfare subsidies)',
      'Cyber resilience of sovereign payment switches'
    ]
  },
  {
    id: 'gd-bank-06',
    domain: 'software',
    canonical_title: 'Monolithic vs Microservices Architectures in Enterprise Systems',
    question_text: 'Topic: Microservices Overkill: Have modern engineering teams prematurely adopted microservices complexity for problems that a well-architected modular monolith could solve faster and cheaper?',
    round: 'Group Discussion',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Hard',
    relevance_score: 93,
    time_limit_seconds: 300,
    what_we_look_for: 'Deep understanding of distributed systems overhead, network latency, observability challenges, and organizational team scaling (Conway’s Law).',
    follow_up_hint: 'Moderator: Ask how team size and communication bandwidth dictate architectural boundaries.',
    discussion_context: 'Companies like Amazon Prime Video, Basecamp, and Segment publicly migrating key components back from microservices or serverless to consolidated services.',
    key_perspectives: [
      'Microservices Merits: Independent team deployments, isolated failure domains, tailored tech stacks for polyglot services.',
      'Microservices Costs: Distributed transactions (2PC/Sagas), eventual consistency debugging, high network serialization costs, complex Kubernetes overhead.',
      'Modular Monolith: Fast compilation, in-memory function calls, ACID transactions, simple CI/CD pipelines, lower cloud infrastructure bills.'
    ],
    expected_points: [
      'Conway’s Law and team organizational topology',
      'Operational tax of tracing, distributed logging, and API gateways',
      'Threshold of scale when decomposition genuinely becomes essential'
    ]
  },
  {
    id: 'gd-bank-07',
    canonical_title: 'Startup vs MNC: Ideal Career Launchpad for Engineering Freshers',
    question_text: 'Topic: Early-Career Trajectory: Is an agile, high-growth startup or a structured Global MNC (e.g. Google, Amazon, TCS, Microsoft) the superior launchpad for engineering freshers?',
    round: 'Group Discussion',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Easy',
    relevance_score: 96,
    time_limit_seconds: 300,
    what_we_look_for: 'Reflective self-awareness, realistic understanding of corporate processes, breadth vs depth trade-offs, and risk appetite.',
    follow_up_hint: 'Moderator: Ask how mentorship and engineering standards (code review, testing culture) differ between the two.',
    discussion_context: 'Campus graduates frequently weigh stability, brand equity, and structured training against ownership, velocity, and rapid equity upside.',
    key_perspectives: [
      'MNC Advantages: Rigorous engineering standards, large-scale distributed systems exposure, structured mentorship, job security, established global brand.',
      'MNC Disadvantages: Bureaucratic approval cycles, hyper-specialized narrow components, slower promotion velocity.',
      'Startup Advantages: Direct end-to-end product ownership, exposure to product strategy and business metrics, steep learning curve.',
      'Startup Disadvantages: High runway risk, irregular working hours, potential lack of formalized code review or testing practices.'
    ],
    expected_points: [
      'Individual personality and risk tolerance',
      'Quality of early technical habits (testing, CI/CD, documentation)',
      'Long-term career optionality'
    ]
  },
  {
    id: 'gd-bank-08',
    domain: 'software',
    canonical_title: 'Open Source Software vs Proprietary Ecosystems in Enterprise AI',
    question_text: 'Topic: Open Source AI Models (Llama, Mistral) vs Proprietary Black-Box APIs (OpenAI, Anthropic): Which model will dominate corporate enterprise adoption over the next decade?',
    round: 'Group Discussion',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Hard',
    relevance_score: 94,
    time_limit_seconds: 300,
    what_we_look_for: 'Awareness of data governance, self-hosting GPU economics, vendor lock-in, latency SLAs, and intellectual property liabilities.',
    follow_up_hint: 'Moderator: Probe the total cost of ownership (TCO) of hosting 70B parameter models on-premises vs API token costs.',
    discussion_context: 'Enterprises face strict compliance mandates (HIPAA, GDPR) requiring them to evaluate proprietary frontier models against fine-tuned open-weights.',
    key_perspectives: [
      'Open Source: Full data privacy, zero data exfiltration, custom fine-tuning on proprietary corpora, immunity from vendor deprecation or pricing hikes.',
      'Proprietary APIs: Zero infrastructure maintenance, access to state-of-the-art frontier reasoning capabilities, turnkey tool-calling and multimodal support.',
      'Enterprise Strategy: Hybrid approach—frontier models for offline synthesis and reasoning, self-hosted compact open models for high-throughput production workloads.'
    ],
    expected_points: [
      'Data residency and compliance in healthcare and banking',
      'Inference optimization techniques (vLLM, quantisation, TensorRT)',
      'Long-term strategic independence'
    ]
  },
  {
    id: 'gd-bank-09',
    canonical_title: 'Social Media Algorithms & Youth Mental Health Regulation',
    question_text: 'Topic: Algorithmic Engagement & Youth Well-being: Should governments legally mandate algorithmic transparency and age verification on social media platforms, or does this overstep state authority?',
    round: 'Group Discussion',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 89,
    time_limit_seconds: 300,
    what_we_look_for: 'Constructive debate on technological responsibility, free expression, privacy risks of biometric age verification, and corporate incentive alignment.',
    follow_up_hint: 'Moderator: Ask how algorithmic curation differs from traditional print/broadcast editorial responsibility.',
    discussion_context: 'Global legislative actions (EU Digital Services Act, US state bills) targeting engagement-optimizing recommendation engines.',
    key_perspectives: [
      'Regulation Advocates: Dopamine-driven feedback loops, cyberbullying, attention fragmentation, algorithmic amplification of polarizing content.',
      'Free Speech / Privacy Counter: Digital ID verification destroys anonymity for vulnerable groups, censorship risks by regulatory bodies.',
      'Technical Solutions: Chronological feeds by default, user-controlled algorithmic weights, daily screen-time soft caps.'
    ],
    expected_points: [
      'Business models based on attention monetization',
      'Enforceability of digital age verification without mass surveillance',
      'Parental responsibility vs platform duty of care'
    ]
  },
  {
    id: 'gd-bank-10',
    domain: 'electrical',
    canonical_title: 'Renewable Energy Transition vs Grid Stability and Baseload Power',
    question_text: 'Topic: Renewable Energy Transition: Can nations achieve 100% renewable power grids without investing in next-generation Nuclear Fission/Fusion as baseload capacity?',
    round: 'Group Discussion',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 91,
    time_limit_seconds: 300,
    what_we_look_for: 'Grounded understanding of electrical grid dynamics, intermittency problems (duck curve), energy storage economics, and nuclear safety evolutions.',
    follow_up_hint: 'Moderator: Probe the role of grid-scale battery storage (BESS) versus Small Modular Reactors (SMRs).',
    discussion_context: 'Industrial clean energy demand surging due to AI data centers, electric vehicles, and semiconductor fabrication plants.',
    key_perspectives: [
      '100% Renewable Camp: Rapid deflation in Solar PV and Wind costs, utility-scale battery storage scaling, smart grid demand response.',
      'Baseload Reality: Solar and wind intermittency requires 4x-5x overbuilding and massive multi-day seasonal storage currently unavailable.',
      'Nuclear SMR Role: Zero-emission high-density baseload power, small physical footprint, 24/7 reliability vital for industrial hubs and hyperscale data centers.'
    ],
    expected_points: [
      'Capital expenditure and construction lead times',
      'The "duck curve" and rapid ramp-rate grid requirements',
      'Nuclear waste management vs solar panel recycling lifecycles'
    ]
  },
  {
    id: 'gd-bank-11',
    domain: 'civil',
    canonical_title: 'Climate-Resilient Infrastructure & Low-Carbon Concrete Mandates',
    question_text: 'Topic: Green Concrete & Climate-Resilient Urban Infrastructure: Should governments mandate low-carbon blended cements and stricter seismic/flood resilience standards even if initial public project costs rise by 15-25%?',
    round: 'Group Discussion',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 96,
    time_limit_seconds: 300,
    what_we_look_for: 'Balanced engineering perspective across structural durability, embodied carbon reduction, lifecycle maintenance cost, and public procurement realities.',
    follow_up_hint: 'Moderator: Ask how engineers validate early strength and code compliance when using fly-ash, GGBS, or geopolymer mixes.',
    discussion_context: 'Portland cement production accounts for roughly 8% of global CO2 emissions while rapid urbanization and extreme rainfall events test bridges, highways, and stormwater networks.',
    key_perspectives: [
      'Lifecycle Economics: Upfront resilience capex dramatically reduces post-disaster rehabilitation and structural retrofit expenses.',
      'Material Supply Chain: Geopolymer and supplementary cementitious materials require regional quality standardization and field curing discipline.',
      'Execution Balance: Phased mandates starting with high-load transit corridors, bridges, and coastal infrastructure.'
    ],
    expected_points: [
      'Embodied carbon vs structural service life and durability',
      'IS/ACI/Eurocode compliance and destructive/non-destructive field testing',
      'Whole-life costing rather than lowest-bid (L1) tendering alone'
    ]
  },
  {
    id: 'gd-bank-12',
    domain: 'mechanical',
    canonical_title: 'Smart Manufacturing Robotics vs Skilled Machinist Workforce',
    question_text: 'Topic: Industry 4.0 Automation & Digital Twins in Precision Manufacturing: How can core manufacturing firms maximize CNC/robotic throughput while upskilling shop-floor mechanical engineers and technicians?',
    round: 'Group Discussion',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 94,
    time_limit_seconds: 300,
    what_we_look_for: 'Practical grasp of manufacturing tolerances, predictive maintenance, capital ROI, and human-robot shop-floor collaboration.',
    follow_up_hint: 'Moderator: Ask about SME supplier readiness where legacy machine tools dominate production lines.',
    discussion_context: 'Automotive, aerospace, and heavy machinery OEMs increasingly adopt automated inspection, additive manufacturing, and digital twin telemetry.',
    key_perspectives: [
      'Quality & Precision: Cobots and closed-loop CNC metrology cut scrap rates and improve repeatability in safety-critical assemblies.',
      'Workforce Transition: Retraining experienced machinists into robotics supervision, CAD/CAM programming, and reliability engineering.',
      'SME Pragmatism: Retrofitting sensors onto existing presses and lathes before full greenfield factory replacement.'
    ],
    expected_points: [
      'OEE (Overall Equipment Effectiveness) and downtime reduction',
      'Tolerance stack-up and ISO quality compliance',
      'Pragmatic capex phasing for tier-2 and tier-3 suppliers'
    ]
  },
  {
    id: 'gd-bank-13',
    domain: 'ece',
    canonical_title: 'Indigenous Semiconductor Fabrication & Edge Hardware Sovereignty',
    question_text: 'Topic: Domestic Semiconductor Fabs vs Asset-Light Chip Design: Should emerging economies subsidize billion-dollar silicon foundries or concentrate capital on VLSI design, OSAT packaging, and embedded edge hardware?',
    round: 'Group Discussion',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 94,
    time_limit_seconds: 300,
    what_we_look_for: 'Understanding of mature vs leading-edge process nodes, semiconductor supply-chain choke points, OSAT packaging, and talent ecosystems.',
    follow_up_hint: 'Moderator: Distinguish sub-5nm logic nodes from 28nm-65nm automotive, power, and IoT silicon demand.',
    discussion_context: 'Global chip shortages highlighted supply-chain concentration across lithography, wafers, and assembly testing.',
    key_perspectives: [
      'Foundry Case: Strategic insulation for automotive MCUs, power electronics, telecom radios, and defense hardware using mature nodes (28nm+).',
      'Design & OSAT Pragmatism: Lower capital barrier in RTL verification, analog mixed-signal design, and advanced packaging while ecosystem matures.',
      'Water, Power & Yield Reality: Fabs demand uninterrupted ultra-pure water, zero-dip power grids, and multi-year yield learning curves.'
    ],
    expected_points: [
      'Mature node industrial demand vs leading-edge consumer SoCs',
      'Importance of ATP/OSAT and chemical/wafer ecosystem',
      'Academia-industry VLSI and embedded firmware talent pipeline'
    ]
  },
  {
    id: 'gd-bank-14',
    domain: 'civil',
    canonical_title: 'Urban Flood Drainage & Retrofitting Aging Bridge Infrastructure',
    question_text: 'Topic: Retrofitting Aging Infrastructure vs New Greenfield Builds: How should municipal agencies prioritize finite capital between seismic/flood retrofitting of existing bridges and drainage networks versus building new highways and metros?',
    round: 'Group Discussion',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 95,
    time_limit_seconds: 300,
    what_we_look_for: 'Risk-based infrastructure prioritization, structural health monitoring (SHM), stormwater capacity planning, and public safety trade-offs.',
    follow_up_hint: 'Moderator: Ask how non-destructive testing (NDT) guides retrofit vs replacement decisions.',
    discussion_context: 'Extreme monsoon events and aging highway decks are increasing structural distress in densely populated metro corridors.',
    key_perspectives: [
      'Retrofit Priority: Preserves embodied carbon, safeguards high-traffic corridors, and prevents catastrophic failures at lower disruption cost.',
      'Greenfield Capacity: Expands mass transit and decongests legacy arterial networks.',
      'Integrated Asset Strategy: Combine SHM sensor telemetry with risk-ranked capital budgets.'
    ],
    expected_points: [
      'Condition assessment via NDT and load rating',
      'Climate-adjusted IDF rainfall curves for urban drainage',
      'Lifecycle maintenance budgets vs political ribbon-cutting projects'
    ]
  },
  {
    id: 'gd-bank-15',
    domain: 'civil',
    canonical_title: 'Modular Precast & BIM Adoption vs Conventional Site Construction',
    question_text: 'Topic: Precast Modular Construction & Digital BIM Coordination: Can industrialized off-site casting and mandatory BIM clash detection transform schedule reliability and quality on large civil projects, or do transport and customization limits hold it back?',
    round: 'Group Discussion',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 94,
    time_limit_seconds: 300,
    what_we_look_for: 'Constructability awareness, tolerance control, heavy crane/logistics trade-offs, and multidisciplinary MEP/structural coordination.',
    follow_up_hint: 'Moderator: Probe seismic connection detailing between precast elements.',
    discussion_context: 'Large metro viaducts, hospitals, and residential towers increasingly weigh precast speed against cast-in-situ flexibility.',
    key_perspectives: [
      'Precast Benefits: Factory-controlled curing, reduced rework, faster erection cycles, lower on-site congestion and dust.',
      'Constraints: High transport cost for oversized segments, strict joint tolerance, upfront mold capex.',
      'BIM Impact: Eliminates costly field clashes prior to concreting and improves BOQ quantity accuracy.'
    ],
    expected_points: [
      'Joint ductility in seismic zones',
      'Site logistics and crane reach limitations',
      'BIM LOD standards across civil, architectural, and MEP teams'
    ]
  },
  {
    id: 'gd-bank-16',
    domain: 'data',
    canonical_title: 'Data Privacy, Algorithmic Bias & Explainable Business Analytics',
    question_text: 'Topic: Predictive Analytics & Automated Decisioning: How should analytics teams balance commercial personalization accuracy against customer privacy, fairness, and explainability when advising business leaders?',
    round: 'Group Discussion',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 95,
    time_limit_seconds: 300,
    what_we_look_for: 'Ethical data stewardship, bias auditing across demographic slices, transparent KPI assumptions, and privacy-preserving analytics.',
    follow_up_hint: 'Moderator: Ask how to communicate model uncertainty and proxy variables to non-technical executives.',
    discussion_context: 'Credit scoring, dynamic pricing, and hiring funnels increasingly rely on statistical scoring models derived from historical user data.',
    key_perspectives: [
      'Business Value: Higher conversion, sharper inventory forecasting, and faster anomaly detection.',
      'Governance Risk: Historical bias amplification, GDPR/DPDP compliance penalties, erosion of customer trust.',
      'Practical Guardrails: Slice-level error audits, differential aggregation, interpretable baselines alongside complex models.'
    ],
    expected_points: [
      'Distinction between correlation and causal fairness',
      'Data minimization and retention controls',
      'Executive interpretability over opaque black-box scores'
    ]
  },
  {
    id: 'gd-bank-17',
    canonical_title: 'Engineering Safety & Quality Standards vs Aggressive Schedules',
    question_text: 'Topic: Safety, Quality & Schedule Pressure: When an engineering project faces severe commercial penalties for delay, how should teams decide whether to compress testing, inspection, or validation stages?',
    round: 'Group Discussion',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 95,
    time_limit_seconds: 300,
    what_we_look_for: 'Professional engineering ethics, risk-matrix thinking, escalation discipline, and clear distinction between negotiable scope and non-negotiable safety margins.',
    follow_up_hint: 'Moderator: Ask for concrete ways to recover schedule without reducing inspection rigor.',
    discussion_context: 'Every engineering discipline—from structural load tests and automotive crash validation to substation commissioning and analytics QA—faces deadline pressure.',
    key_perspectives: [
      'Non-Negotiable Safety: Skipping statutory tests or tolerance checks creates catastrophic human, legal, and reputational liability.',
      'Smart Acceleration: Parallelizing independent checks, early defect capture, and phasing non-critical scope.',
      'Transparent Escalation: Quantifying failure cost and schedule risk objectively for leadership.'
    ],
    expected_points: [
      'Cost of poor quality vs delay penalty trade-off',
      'Root-cause scheduling bottlenecks vs testing cuts',
      'Documented sign-off and independent verification'
    ]
  },
  {
    id: 'gd-bank-18',
    domain: 'mechanical',
    canonical_title: 'Circular Manufacturing, Lightweight Composites & Remanufacturing',
    question_text: 'Topic: Right-to-Repair & Remanufacturing in Industrial Machinery: Should OEMs redesign assemblies for disassembly, repairability, and recycled alloys even if unit assembly costs rise upfront?',
    round: 'Group Discussion',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 93,
    time_limit_seconds: 300,
    what_we_look_for: 'DFMA understanding, fatigue/material lifecycle thinking, fastening vs permanent joining trade-offs, and warranty/spare-part economics.',
    follow_up_hint: 'Moderator: Probe how modular fasteners affect weight, vibration, and sealing integrity.',
    discussion_context: 'Automotive, aerospace, and heavy equipment sectors face strict Extended Producer Responsibility (EPR) and sustainability mandates.',
    key_perspectives: [
      'Circular Value: Lower lifecycle scrap, reliable spare-part revenue, and compliance with EPR directives.',
      'Engineering Constraints: Weight penalties, NVH/sealing challenges with bolted joints vs adhesives or welds.',
      'Balanced Approach: Modularize high-wear subsystems while preserving bonded/welded primary load paths.'
    ],
    expected_points: [
      'Design for Disassembly (DfD) vs structural stiffness',
      'Recycled alloy consistency and fatigue validation',
      'Total lifecycle carbon footprint'
    ]
  },
  {
    id: 'gd-bank-19',
    domain: 'electrical',
    canonical_title: 'Smart Substations, HVDC Corridors & Distributed Solar Protection',
    question_text: 'Topic: Distributed Rooftop Solar & Grid Protection: How should utilities redesign substation protection relays, voltage regulation, and HVDC interconnects to safely handle bidirectional power flow at scale?',
    round: 'Group Discussion',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 94,
    time_limit_seconds: 300,
    what_we_look_for: 'Grounded appreciation of fault currents, directional protection, inverter-based grid inertia, and capex priorities.',
    follow_up_hint: 'Moderator: Contrast synchronous generator fault contribution with inverter-based renewables.',
    discussion_context: 'Rapid feeder-level solar and EV charger deployment creates reverse power flow and voltage rise beyond legacy radial grid assumptions.',
    key_perspectives: [
      'Protection Evolution: Directional overcurrent relays, SCADA/IEC 61850 automation, and adaptive protection settings.',
      'Stability Tools: Grid-forming inverters, synchronous condensers, and battery storage buffering.',
      'Investment Trade-offs: Prioritizing congested feeders and HVDC corridors over blanket replacement.'
    ],
    expected_points: [
      'Bidirectional fault current coordination',
      'Voltage regulation and reactive power support',
      'Grid-forming vs grid-following inverters'
    ]
  },
  {
    id: 'gd-bank-20',
    domain: 'ece',
    canonical_title: 'On-Device Edge Intelligence vs Cloud Offloading in Embedded Systems',
    question_text: 'Topic: Edge Processing vs Cloud Connectivity in Embedded Products: For battery-powered automotive, medical, and industrial devices, should compute stay locally on MCUs/NPUs or offload heavy tasks to the cloud?',
    round: 'Group Discussion',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 94,
    time_limit_seconds: 300,
    what_we_look_for: 'Clear power-budget, deterministic latency, fail-safe connectivity, BOM cost, and security trade-offs.',
    follow_up_hint: 'Moderator: Ask how OTA firmware updates and thermal envelopes influence silicon selection.',
    discussion_context: 'Industrial IoT and ADAS systems demand predictable real-time response even during intermittent wireless coverage.',
    key_perspectives: [
      'Edge Case: Deterministic sub-10ms latency, zero RF transmission power spikes, offline resilience, privacy by design.',
      'Cloud Case: Unlimited compute for fleet analytics, simpler device BOM, centralized model updates.',
      'Hybrid Design: Local safety-critical loop on RTOS/MCU with asynchronous cloud diagnostics.'
    ],
    expected_points: [
      'Power budget (mW) and battery longevity',
      'Fail-safe deterministic behavior without network',
      'BOM cost vs recurring cellular/cloud fees'
    ]
  },
  {
    id: 'gd-bank-21',
    domain: 'data',
    canonical_title: 'Real-Time Streaming Dashboards vs Curated Batch Analytics',
    question_text: 'Topic: Real-Time KPIs vs Curated Batch Reporting: Should business organizations invest heavily in sub-second streaming dashboards for every metric, or do validated daily/weekly batch reports produce better executive decisions?',
    round: 'Group Discussion',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 93,
    time_limit_seconds: 300,
    what_we_look_for: 'Business pragmatism around decision latency, data quality reconciliation, metric noise, and analytics cost.',
    follow_up_hint: 'Moderator: Give examples of metrics that genuinely need live alerts vs those hurt by noisy short windows.',
    discussion_context: 'E-commerce, logistics, and fintech leadership often debate whether live operational monitors improve strategic decisions.',
    key_perspectives: [
      'Streaming Use Cases: Fraud blocking, checkout outage monitoring, fleet SLA dispatch.',
      'Batch Strengths: Complete late-arriving event reconciliation, consistent definitions, lower compute cost, reduced reactive knee-jerk decisions.',
      'Tiered Architecture: Reserve live feeds for operational alerts and curated batch models for boardroom KPIs.'
    ],
    expected_points: [
      'Actionability vs latency SLA',
      'Data completeness and late-arriving records',
      'Noise-driven overreaction to short-term fluctuations'
    ]
  }
];

// ── ROUND 2: APTITUDE & LOGICAL REASONING BANK ──────────────────────────────
export const APTITUDE_BANK: CuratedQuestionDefinition[] = [
  {
    id: 'apt-bank-01',
    canonical_title: 'Quantitative: Work and Time Efficiency',
    question_text: 'A and B working together can complete an engineering project phase in 12 days. If A works twice as fast as B, in how many days can A alone complete the entire phase?',
    round: 'Aptitude & Logical Reasoning',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Easy',
    relevance_score: 95,
    time_limit_seconds: 90,
    aptitude_options: [
      'A) 15 days',
      'B) 18 days',
      'C) 24 days',
      'D) 36 days'
    ],
    correct_answer: 'B) 18 days',
    explanation: 'Step 1: Let B’s daily work rate be x. Since A is twice as fast, A’s daily work rate = 2x.\nStep 2: Combined work rate = x + 2x = 3x.\nStep 3: Together they finish in 12 days, so 3x = 1/12 => x = 1/36 (B finishes in 36 days).\nStep 4: A’s work rate is 2x = 2/36 = 1/18. Therefore, A alone finishes the task in 18 days.',
    what_we_look_for: 'Quick ratio formulation, accurate reciprocals calculation, and avoidance of arithmetic errors.'
  },
  {
    id: 'apt-bank-02',
    canonical_title: 'Quantitative: Speed, Distance and Relative Velocity',
    question_text: 'Two trains of length 140 meters and 160 meters are traveling on parallel tracks towards each other with speeds of 72 km/h and 54 km/h respectively. How many seconds will it take for them to completely cross each other from the moment they meet?',
    round: 'Aptitude & Logical Reasoning',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 94,
    time_limit_seconds: 90,
    aptitude_options: [
      'A) 7.5 seconds',
      'B) 8.57 seconds',
      'C) 9.25 seconds',
      'D) 10.0 seconds'
    ],
    correct_answer: 'B) 8.57 seconds',
    explanation: 'Step 1: Total distance to cover = Sum of train lengths = 140m + 160m = 300 meters.\nStep 2: Relative speed (moving in opposite directions) = 72 km/h + 54 km/h = 126 km/h.\nStep 3: Convert km/h to m/s: 126 * (5/18) = 7 * 5 = 35 m/s.\nStep 4: Time taken = Total Distance / Relative Speed = 300 / 35 = 60 / 7 ≈ 8.57 seconds.',
    what_we_look_for: 'Unit conversion mastery (km/h to m/s factor 5/18) and relative motion vector addition.'
  },
  {
    id: 'apt-bank-03',
    canonical_title: 'Quantitative: Probability and Combinatorics',
    question_text: 'A box contains 4 red, 5 green, and 6 blue sensor components. If 3 components are chosen at random without replacement, what is the probability that exactly one component is green and two are blue?',
    round: 'Aptitude & Logical Reasoning',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 93,
    time_limit_seconds: 120,
    aptitude_options: [
      'A) 15/91',
      'B) 30/91',
      'C) 45/455',
      'D) 75/455'
    ],
    correct_answer: 'A) 15/91',
    explanation: 'Step 1: Total components = 4 + 5 + 6 = 15.\nStep 2: Total ways to pick 3 components = 15C3 = (15 * 14 * 13) / (3 * 2 * 1) = 5 * 7 * 13 = 455.\nStep 3: Favorable ways = (Ways to pick 1 green out of 5) * (Ways to pick 2 blue out of 6) = 5C1 * 6C2 = 5 * (6 * 5 / 2) = 5 * 15 = 75.\nStep 4: Probability = 75 / 455 = (15 * 5) / (91 * 5) = 15/91.',
    what_we_look_for: 'Correct selection of combinations over permutations and algebraic reduction of fraction.'
  },
  {
    id: 'apt-bank-04',
    canonical_title: 'Logical Reasoning: Syllogisms and Deduction',
    question_text: 'Statements:\n1. All calibrated instruments are verified assets.\n2. Some verified assets use automated loggers.\n3. No automated logger is unreliable.\n\nConclusions:\nI. Some calibrated instruments use automated loggers.\nII. Some verified assets are not unreliable.\nIII. All unreliable units are not automated loggers.\n\nWhich conclusions logically follow?',
    round: 'Aptitude & Logical Reasoning',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 92,
    time_limit_seconds: 90,
    aptitude_options: [
      'A) Only I follows',
      'B) Only II and III follow',
      'C) Only I and II follow',
      'D) All I, II, and III follow'
    ],
    correct_answer: 'B) Only II and III follow',
    explanation: 'Step 1: Statement 2 says "Some verified assets use automated loggers" and Statement 3 says "No automated logger is unreliable". The subset of verified assets using automated loggers cannot be unreliable. Hence Conclusion II follows.\nStep 2: "No automated logger is unreliable" implies its contrapositive: "All unreliable units are not automated loggers". Hence Conclusion III follows.\nStep 3: While all calibrated instruments are verified assets, no direct overlap is guaranteed between calibrated instruments and automated loggers. Hence Conclusion I does not definitely follow.',
    what_we_look_for: 'Formal deductive logic analysis avoiding assumptions beyond given premises.'
  },
  {
    id: 'apt-bank-05',
    canonical_title: 'Logical Reasoning: Circular Seating Arrangement',
    question_text: 'Six engineers (P, Q, R, S, T, and U) sit around a circular table facing the center.\n- P sits second to the right of T.\n- Q sits adjacent to both P and S.\n- U does not sit adjacent to T.\n\nWho sits directly opposite to Q?',
    round: 'Aptitude & Logical Reasoning',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 90,
    time_limit_seconds: 120,
    aptitude_options: [
      'A) R',
      'B) T',
      'C) U',
      'D) S'
    ],
    correct_answer: 'B) T',
    explanation: 'Step 1: Fix position of T at 6 o’clock (Position 1). Since P is 2nd to the right of T, clockwise positions: 1: T, 2: vacant, 3: P.\nStep 2: Q is adjacent to P and S. So Q must be at Position 4 (with S at 5) or Position 2 (with S at 1, but T is at 1, impossible). Therefore, Q = Position 4, S = Position 5.\nStep 3: Remaining positions are 2 and 6. Positions around circle: 1:T, 2:vacant, 3:P, 4:Q, 5:S, 6:vacant.\nStep 4: U does not sit next to T (cannot be 2 or 6). Wait: circle has 6 spots: opposite to 1 is 4; opposite to 2 is 5; opposite to 3 is 6. Q is at position 4, directly opposite to position 1 (T). Hence T sits directly opposite Q.',
    what_we_look_for: 'Spatial diagramming, constraint elimination, and circular parity verification.'
  },
  {
    id: 'apt-bank-06',
    canonical_title: 'Quantitative: Percentages, Profit and Markup',
    question_text: 'An industrial equipment supplier marks up the retail price of precision assembly units by 40% above cost. During an annual promotion, they offer a 20% discount on the marked price. What is the net profit percentage earned by the supplier?',
    round: 'Aptitude & Logical Reasoning',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Easy',
    relevance_score: 94,
    time_limit_seconds: 75,
    aptitude_options: [
      'A) 10%',
      'B) 12%',
      'C) 15%',
      'D) 20%'
    ],
    correct_answer: 'B) 12%',
    explanation: 'Step 1: Let Cost Price (CP) = 100.\nStep 2: Marked Price (MP) with 40% markup = 100 + 40 = 140.\nStep 3: Selling Price (SP) after 20% discount on MP = 140 * (1 - 0.20) = 140 * 0.8 = 112.\nStep 4: Net Profit = SP - CP = 112 - 100 = 12.\nStep 5: Net Profit % = (12 / 100) * 100 = 12%.',
    what_we_look_for: 'Direct application of successive percentage change formula: a + b + (a*b)/100 = 40 - 20 - (40*20)/100 = 20 - 8 = 12%.'
  },
  {
    id: 'apt-bank-07',
    canonical_title: 'Logical Reasoning: Number and Alphabet Series',
    question_text: 'Find the next term in the alphanumeric sequence: 2A4, 5C9, 10F16, 17J25, ?',
    round: 'Aptitude & Logical Reasoning',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 91,
    time_limit_seconds: 90,
    aptitude_options: [
      'A) 24O36',
      'B) 26O36',
      'C) 26P36',
      'D) 27O36'
    ],
    correct_answer: 'B) 26O36',
    explanation: 'Step 1: Examine the first number: 2, 5, 10, 17...\nDifferences: +3, +5, +7... Next difference is +9. So 17 + 9 = 26.\nStep 2: Examine the letter: A(1), C(3), F(6), J(10)...\nLetter index differences: +2, +3, +4... Next difference is +5. 10 + 5 = 15 = O.\nStep 3: Examine the last number: 4 (2^2), 9 (3^2), 16 (4^2), 25 (5^2)... Next square is 6^2 = 36.\nStep 4: Combining elements yields: 26O36.',
    what_we_look_for: 'Multidimensional pattern decomposition and arithmetic progression recognition.'
  },
  {
    id: 'apt-bank-08',
    canonical_title: 'Quantitative: Mixtures and Alligation',
    question_text: 'A materials engineer blends two alloy batches. Batch X contains 90% copper and Batch Y contains 60% copper. In what ratio must Batch X and Batch Y be blended so that the resulting alloy contains exactly 78% copper?',
    round: 'Aptitude & Logical Reasoning',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Easy',
    relevance_score: 93,
    time_limit_seconds: 75,
    aptitude_options: [
      'A) 2 : 3',
      'B) 3 : 2',
      'C) 3 : 4',
      'D) 4 : 3'
    ],
    correct_answer: 'B) 3 : 2',
    explanation: 'Step 1: Apply Rule of Alligation:\nCheaper (Y) = 60%, Dearer (X) = 90%, Mean = 78%.\nStep 2: (Dearer - Mean) = 90 - 78 = 12.\nStep 3: (Mean - Cheaper) = 78 - 60 = 18.\nStep 4: Ratio of Quantity(X) to Quantity(Y) = (Mean - Cheaper) / (Dearer - Mean) = 18 / 12 = 3 / 2 = 3 : 2.',
    what_we_look_for: 'Efficient application of alligation cross-difference method.'
  },
  {
    id: 'apt-bank-09',
    canonical_title: 'Verbal Reasoning: Critical Thinking and Argument Weakening',
    question_text: 'Context: "An engineering firm reports that remote project engineers close 25% more work tickets per day than on-site engineers. The Operations Director concludes that remote work directly increases engineering productivity."\n\nWhich of the following, if true, most seriously weakens the director’s conclusion?',
    round: 'Aptitude & Logical Reasoning',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 92,
    time_limit_seconds: 90,
    aptitude_options: [
      'A) Remote engineers spend less time in informal team discussions than on-site engineers.',
      'B) Ticket closure volume does not correlate with deliverable quality, and remote submissions required 40% more rework after quality audits.',
      'C) On-site engineers use dual-monitor workstations provided by the company.',
      'D) The company hired more senior engineers in the remote cohort than in the on-site cohort.'
    ],
    correct_answer: 'B) Ticket closure volume does not correlate with deliverable quality, and remote submissions required 40% more rework after quality audits.',
    explanation: 'The argument assumes that "more closed tickets equals higher engineering productivity". Option B directly undermines that assumption by showing higher ticket volume came with significantly higher rework rates, proving volume alone is a misleading proxy for actual productivity.',
    what_we_look_for: 'Identifying metric flaws (Goodhart’s Law) and identifying core premise assumptions.'
  },
  {
    id: 'apt-bank-10',
    canonical_title: 'Quantitative: Clocks and Angles',
    question_text: 'At what time between 4:00 and 5:00 o’clock will the hour hand and minute hand of an analog clock be perpendicular (forming an angle of exactly 90 degrees) for the first time?',
    round: 'Aptitude & Logical Reasoning',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Hard',
    relevance_score: 89,
    time_limit_seconds: 120,
    aptitude_options: [
      'A) 4 hours 5 5/11 minutes',
      'B) 4 hours 38 2/11 minutes',
      'C) 4 hours 10 10/11 minutes',
      'D) 4 hours 15 minutes'
    ],
    correct_answer: 'A) 4 hours 5 5/11 minutes',
    explanation: 'Step 1: Formula for angle θ between clock hands at H hours and M minutes is: θ = |30H - (11/2)M|.\nStep 2: At H = 4, we want θ = 90 degrees for the first time (when minute hand is behind hour hand).\nStep 3: 30(4) - (11/2)M = 90 => 120 - 90 = (11/2)M => 30 = (11/2)M => M = 60/11 = 5 5/11 minutes.\nStep 4: The hands are perpendicular for the first time at 4 hours 5 5/11 minutes.',
    what_we_look_for: 'Relative angular speed comprehension (minute hand moves 6°/min, hour hand moves 0.5°/min, relative speed 5.5°/min).'
  }
];

// ── ROUND 3: CODING / TECHNICAL BANK ────────────────────────────────────────
export const CODING_TECHNICAL_BANK: CuratedQuestionDefinition[] = [
  {
    id: 'code-bank-01',
    canonical_title: 'Design Least Recently Used (LRU) Cache',
    question_text: 'Implement a Least Recently Used (LRU) Cache that supports `get(key)` and `put(key, value)` operations, both executing in O(1) average time complexity. When the cache reaches its capacity limit, it must invalidate and evict the least recently accessed item before inserting a new item.',
    round: 'Coding / Technical',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 98,
    time_limit_seconds: 1200,
    requires_coding: true,
    coding_language: 'typescript',
    constraints: [
      '1 <= capacity <= 3000',
      '0 <= key <= 10^4',
      '0 <= value <= 10^5',
      'At most 2 * 10^5 total calls will be made to get and put.'
    ],
    examples: [
      {
        input: 'LRUCache cache = new LRUCache(2);\ncache.put(1, 1);\ncache.put(2, 2);\ncache.get(1); // returns 1\ncache.put(3, 3); // evicts key 2\ncache.get(2); // returns -1 (not found)\ncache.put(4, 4); // evicts key 1\ncache.get(1); // returns -1 (not found)\ncache.get(3); // returns 3\ncache.get(4); // returns 4',
        output: '[null, null, null, 1, null, -1, null, -1, 3, 4]',
        explanation: 'Key 2 is evicted when key 3 is added because key 1 was accessed by get(1).'
      }
    ],
    expected_complexity: {
      time: 'O(1) for both get and put operations',
      space: 'O(capacity) space for the doubly linked list and hash map'
    },
    what_we_look_for: 'Clean composition of a Hash Map and a Doubly Linked List with dummy head and tail sentinel nodes to eliminate null pointer checks.',
    expected_points: [
      'Hash map stores key -> Node pointer for O(1) lookup',
      'Doubly linked list maintains access ordering for O(1) removal and head insertion',
      'Eviction removes node preceding tail sentinel and deletes entry from hash map'
    ]
  },
  {
    id: 'code-bank-02',
    canonical_title: 'Trapping Rain Water (Two Pointers)',
    question_text: 'Given `n` non-negative integers representing an elevation map where the width of each bar is 1, compute how much water it can trap after raining.',
    round: 'Coding / Technical',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Hard',
    relevance_score: 97,
    time_limit_seconds: 1200,
    requires_coding: true,
    coding_language: 'typescript',
    constraints: [
      'n == height.length',
      '1 <= n <= 2 * 10^4',
      '0 <= height[i] <= 10^5'
    ],
    examples: [
      {
        input: 'height = [0,1,0,2,1,0,1,3,2,1,2,1]',
        output: '6',
        explanation: 'The elevation map traps 6 units of rain water between the vertical peaks.'
      },
      {
        input: 'height = [4,2,0,3,2,5]',
        output: '9',
        explanation: 'Traps 9 units of water.'
      }
    ],
    expected_complexity: {
      time: 'O(n) single pass',
      space: 'O(1) auxiliary space using two pointers'
    },
    what_we_look_for: 'Optimal two-pointer approach tracking left_max and right_max without allocating auxiliary arrays.',
    expected_points: [
      'Maintain left and right boundary pointers',
      'Move the pointer with the smaller max height inward',
      'Accumulate water at current position as max_height - current_height'
    ]
  },
  {
    id: 'code-bank-03',
    canonical_title: 'Longest Substring Without Repeating Characters',
    question_text: 'Given a string `s`, find the length of the longest substring without repeating characters using the sliding window technique.',
    round: 'Coding / Technical',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 96,
    time_limit_seconds: 900,
    requires_coding: true,
    coding_language: 'typescript',
    constraints: [
      '0 <= s.length <= 5 * 10^4',
      's consists of English letters, digits, symbols and spaces.'
    ],
    examples: [
      {
        input: 's = "abcabcbb"',
        output: '3',
        explanation: 'The answer is "abc", with length 3.'
      },
      {
        input: 's = "bbbbb"',
        output: '1',
        explanation: 'The answer is "b", with length 1.'
      },
      {
        input: 's = "pwwkew"',
        output: '3',
        explanation: 'The answer is "wke", with length 3 ("pwke" is a subsequence, not substring).'
      }
    ],
    expected_complexity: {
      time: 'O(n) single pass across string characters',
      space: 'O(min(n, m)) where m is character charset size'
    },
    what_we_look_for: 'Sliding window technique using a hash map storing last seen index of each character to skip duplicate indices directly.',
    expected_points: [
      'Two pointers representing window [left, right]',
      'When duplicate encountered, jump left pointer to max(left, lastSeenIndex + 1)',
      'Update max length at each iteration'
    ]
  },
  {
    id: 'code-bank-04',
    canonical_title: 'Course Schedule (Cycle Detection in Directed Graph)',
    question_text: 'There are a total of `numCourses` courses you have to take, labeled from 0 to numCourses - 1. You are given an array `prerequisites` where `prerequisites[i] = [a, b]` indicates that you must take course `b` first if you want to take course `a`. Return true if you can finish all courses; otherwise, return false.',
    round: 'Coding / Technical',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 95,
    time_limit_seconds: 1200,
    requires_coding: true,
    coding_language: 'typescript',
    constraints: [
      '1 <= numCourses <= 2000',
      '0 <= prerequisites.length <= 5000',
      'prerequisites[i].length == 2',
      '0 <= a, b < numCourses',
      'All prerequisite pairs are unique.'
    ],
    examples: [
      {
        input: 'numCourses = 2, prerequisites = [[1,0]]',
        output: 'true',
        explanation: 'Take course 0 then course 1.'
      },
      {
        input: 'numCourses = 2, prerequisites = [[1,0],[0,1]]',
        output: 'false',
        explanation: 'Cycle exists: course 1 requires 0, but course 0 requires 1.'
      }
    ],
    expected_complexity: {
      time: 'O(V + E) where V = numCourses and E = prerequisites count',
      space: 'O(V + E) for adjacency list and indegree array'
    },
    what_we_look_for: 'Kahn’s algorithm (BFS with indegree array) or DFS with 3-color state tracking (UNVISITED, VISITING, VISITED) to detect cycles.',
    expected_points: [
      'Build adjacency list and compute indegree of every vertex',
      'Push nodes with indegree 0 to a queue',
      'Process queue, decrement indegree of neighbors, check if total processed == numCourses'
    ]
  },
  {
    id: 'code-bank-05',
    canonical_title: 'Merge K Sorted Linked Lists',
    question_text: 'You are given an array of `k` linked-lists `lists`, each linked-list is sorted in ascending order. Merge all the linked-lists into one sorted linked-list and return it.',
    round: 'Coding / Technical',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Hard',
    relevance_score: 96,
    time_limit_seconds: 1200,
    requires_coding: true,
    coding_language: 'typescript',
    constraints: [
      'k == lists.length',
      '0 <= k <= 10^4',
      '0 <= lists[i].length <= 500',
      '-10^4 <= lists[i][j] <= 10^4',
      'lists[i] is sorted in ascending order.',
      'The sum of lists[i].length will not exceed 10^4.'
    ],
    examples: [
      {
        input: 'lists = [[1,4,5],[1,3,4],[2,6]]',
        output: '[1,1,2,3,4,4,5,6]',
        explanation: 'All lists merged in ascending order.'
      }
    ],
    expected_complexity: {
      time: 'O(N log k) where N is total number of nodes across all k lists',
      space: 'O(k) auxiliary space for min-heap priority queue'
    },
    what_we_look_for: 'Use of a Min-Heap (Priority Queue) or Divide-and-Conquer pairwise merging to achieve O(N log k) instead of naive O(N * k).',
    expected_points: [
      'Min-heap stores current head node of each of the k lists',
      'Extract min node, attach to result list, push next node from that list into heap',
      'Correctly handle empty lists and k=0 edge case'
    ]
  },
  {
    id: 'code-bank-06',
    canonical_title: 'Lowest Common Ancestor in a Binary Tree',
    question_text: 'Given a binary tree, find the lowest common ancestor (LCA) of two given nodes `p` and `q` in the tree. According to the definition of LCA on Wikipedia: "The lowest common ancestor is defined between two nodes p and q as the lowest node in T that has both p and q as descendants (where we allow a node to be a descendant of itself)."',
    round: 'Coding / Technical',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 94,
    time_limit_seconds: 900,
    requires_coding: true,
    coding_language: 'typescript',
    constraints: [
      'The number of nodes in the tree is in the range [2, 10^5].',
      '-10^9 <= Node.val <= 10^9',
      'All Node.val are unique.',
      'p != q',
      'p and q will exist in the tree.'
    ],
    examples: [
      {
        input: 'root = [3,5,1,6,2,0,8,null,null,7,4], p = 5, q = 1',
        output: '3',
        explanation: 'The LCA of nodes 5 and 1 is 3.'
      },
      {
        input: 'root = [3,5,1,6,2,0,8,null,null,7,4], p = 5, q = 4',
        output: '5',
        explanation: 'The LCA of nodes 5 and 4 is 5, since a node can be a descendant of itself.'
      }
    ],
    expected_complexity: {
      time: 'O(N) where N is number of nodes in tree',
      space: 'O(H) recursion stack where H is tree height'
    },
    what_we_look_for: 'Recursive post-order traversal bubbling up found nodes from left and right subtrees.',
    expected_points: [
      'Base cases: root is null, root == p, or root == q',
      'Recurse on left and right subtrees',
      'If both left and right return non-null, root is LCA; if only one returns non-null, propagate it up'
    ]
  },
  {
    id: 'code-bank-07',
    canonical_title: 'Coin Change: Minimum Coins Required (DP)',
    question_text: 'You are given an integer array `coins` representing coins of different denominations and an integer `amount` representing a total amount of money. Return the fewest number of coins that you need to make up that amount. If that amount of money cannot be made up by any combination of the coins, return -1.',
    round: 'Coding / Technical',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 93,
    time_limit_seconds: 900,
    requires_coding: true,
    coding_language: 'typescript',
    constraints: [
      '1 <= coins.length <= 12',
      '1 <= coins[i] <= 2^31 - 1',
      '0 <= amount <= 10^4'
    ],
    examples: [
      {
        input: 'coins = [1,2,5], amount = 11',
        output: '3',
        explanation: '11 = 5 + 5 + 1 (3 coins total).'
      },
      {
        input: 'coins = [2], amount = 3',
        output: '-1',
        explanation: 'Amount 3 cannot be formed using only coin 2.'
      }
    ],
    expected_complexity: {
      time: 'O(amount * coins.length)',
      space: 'O(amount) space for DP table'
    },
    what_we_look_for: 'Bottom-up 1D Dynamic Programming with state initialization to amount + 1 (infinity sentinel).',
    expected_points: [
      'Initialize dp array of size amount + 1 with Infinity, dp[0] = 0',
      'For each coin and for each i from coin to amount: dp[i] = min(dp[i], dp[i - coin] + 1)',
      'Return dp[amount] > amount ? -1 : dp[amount]'
    ]
  },
  {
    id: 'code-bank-08',
    canonical_title: 'SQL: Find Employees Earning More Than Their Department Average',
    question_text: 'Write an SQL query to find all employees whose salary is strictly greater than the average salary of their respective department. Return Employee ID, Name, Department Name, Employee Salary, and Department Average Salary (rounded to 2 decimal places).',
    round: 'Coding / Technical',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 95,
    time_limit_seconds: 600,
    requires_coding: true,
    coding_language: 'sql',
    constraints: [
      'Schema: employees(id INT, name VARCHAR, salary DECIMAL, department_id INT)',
      'Schema: departments(id INT, name VARCHAR)',
      'Handle departments with single employees gracefully.'
    ],
    examples: [
      {
        input: 'Employees: [(1, "Alice", 90000, 10), (2, "Bob", 60000, 10), (3, "Charlie", 70000, 20)]\nDepartments: [(10, "Engineering"), (20, "Sales")]',
        output: 'Alice | Engineering | 90000 | 75000.00',
        explanation: 'Alice earns 90k which is > Dept 10 average (75k).'
      }
    ],
    expected_complexity: {
      time: 'O(N) single partition scan via window function or indexed join',
      space: 'O(N) for window partition buffer'
    },
    what_we_look_for: 'Proficiency with SQL window functions `AVG(salary) OVER (PARTITION BY department_id)` instead of slow correlated subqueries.',
    expected_points: [
      'Window function AVG() OVER(PARTITION BY department_id)',
      'Common Table Expression (CTE) or subquery wrapper for outer WHERE filter',
      'Explicit JOIN with departments table for department name'
    ]
  },
  {
    id: 'code-bank-09',
    canonical_title: 'Hardware & Embedded: Interrupt Latency and ISR Design',
    question_text: 'In an embedded microcontroller system running a real-time OS (RTOS), explain the causes of Interrupt Latency. What architectural guidelines must firmware engineers follow when writing an Interrupt Service Routine (ISR) to prevent priority inversion, deadlocks, and missed deadlines?',
    round: 'Coding / Technical',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Hard',
    relevance_score: 94,
    time_limit_seconds: 600,
    requires_coding: false,
    what_we_look_for: 'Clear hardware-level understanding of context saving, interrupt masking, nested interrupts, and deferred processing techniques (bottom-half handlers).',
    expected_points: [
      'Causes: context switching overhead, critical sections disabling interrupts, pipeline flush',
      'ISR guidelines: Keep ISR ultra-short, never use blocking calls (sleep, mutex wait), defer heavy work to RTOS task via ring buffer/event flag',
      'Use of volatile keyword for shared variables between ISR and thread code'
    ]
  },
  {
    id: 'code-bank-10',
    canonical_title: 'Core Engineering: CMOS Inverter Static and Dynamic Power Dissipation',
    question_text: 'Derive the equations for static and dynamic power dissipation in a CMOS logic gate. Explain how scaling threshold voltage (Vt) impacts subthreshold leakage current, and describe two techniques used in modern VLSI design to mitigate static leakage in sub-7nm process nodes.',
    round: 'Coding / Technical',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Hard',
    relevance_score: 93,
    time_limit_seconds: 600,
    requires_coding: false,
    what_we_look_for: 'Mathematical derivation of P_dyn = alpha * C * Vdd^2 * f, understanding of subthreshold leakage equation, FinFET/GAA architecture, and power gating/MTCMOS.',
    expected_points: [
      'P_dynamic = C_load * Vdd^2 * f * activity_factor + short_circuit current',
      'P_static = I_leakage * Vdd (subthreshold, gate oxide tunneling, reverse-bias junction)',
      'Mitigation: Multi-threshold CMOS (MTCMOS / power gating), FinFET / Gate-All-Around (GAA) electrostatic gate control'
    ]
  }
];

// ── ROUND 4: HR & BEHAVIORAL BANK ───────────────────────────────────────────
export const HR_BEHAVIORAL_BANK: CuratedQuestionDefinition[] = [
  {
    id: 'hr-bank-01',
    canonical_title: 'STAR: Resolving a Technical Disagreement with a Teammate',
    question_text: 'Tell me about a time when you had a strong disagreement with a peer, senior engineer, or teammate regarding a technical design choice or implementation approach. How did you handle the situation, and what was the outcome?',
    round: 'HR & Behavioral',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 98,
    time_limit_seconds: 180,
    behavioral_criteria: {
      competency: 'Conflict Resolution & Professional Maturity',
      positive_indicators: [
        'Uses empirical benchmarks and data rather than emotional assertions',
        'Demonstrates genuine active listening and willingness to adopt the other person’s idea if superior',
        'Focuses on team delivery and shared business objectives',
        'Respects consensus after debate (disagree and commit)'
      ],
      negative_indicators: [
        'Exhibits stubbornness or personal resentment',
        'Escalates immediately to management without bilateral peer discussion',
        'Blames the other engineer or speaks dismissively of colleagues'
      ]
    },
    what_we_look_for: 'Evidence of empirical problem-solving, emotional maturity, respectful debate, and the STAR framework (Situation, Task, Action, Result).'
  },
  {
    id: 'hr-bank-02',
    canonical_title: 'STAR: Handling a Critical Failure or Missed Deadline',
    question_text: 'Describe a situation where a technical defect, project deliverable, or academic deadline failed due to an error on your part. What immediate actions did you take, how did you communicate with stakeholders, and what safeguards did you put in place to prevent recurrence?',
    round: 'HR & Behavioral',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 97,
    time_limit_seconds: 180,
    behavioral_criteria: {
      competency: 'Accountability & Blameless Post-Mortem Culture',
      positive_indicators: [
        'Takes immediate personal ownership without deflecting blame onto others',
        'Proactively communicates the issue with clear mitigation timelines',
        'Conducts a root-cause analysis (5 Whys methodology)',
        'Implements automated testing or procedural guardrails to permanently eliminate the defect'
      ],
      negative_indicators: [
        'Blames external tools, teammates, or vague requirements',
        'Attempts to conceal or downplay the impact of the error',
        'Fails to institute institutional learning from the mistake'
      ]
    },
    what_we_look_for: 'Radical ownership, psychological safety, transparent communication, and preventive engineering mindset.'
  },
  {
    id: 'hr-bank-03',
    canonical_title: 'STAR: Navigating Ambiguous or Rapidly Changing Requirements',
    question_text: 'Tell me about a project where the requirements were vague, conflicting, or changed significantly halfway through development. How did you establish clarity, make engineering progress, and prevent scope creep?',
    round: 'HR & Behavioral',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 95,
    time_limit_seconds: 180,
    behavioral_criteria: {
      competency: 'Thriving in Ambiguity & Bias for Action',
      positive_indicators: [
        'Formulates working assumptions, documents them, and validates them proactively with stakeholders',
        'Builds iterative prototypes or MVPs to solicit rapid feedback',
        'Decomposes vague problems into concrete deliverable milestones',
        'Identifies high-risk unknowns early'
      ],
      negative_indicators: [
        'Remains paralyzed waiting for perfect specifications',
        'Builds excessive unrequested features that need to be scrapped',
        'Shows frustration when client or market priorities shift'
      ]
    },
    what_we_look_for: 'Proactive requirement shaping, rapid prototyping, and comfort operating in uncertain conditions.'
  },
  {
    id: 'hr-bank-04',
    canonical_title: 'Motivation: Why This Company and Career Alignment',
    question_text: 'Why do you want to join our organization specifically, and how does this engineering role align with your 3-to-5 year career aspirations compared to other technology firms?',
    round: 'HR & Behavioral',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Easy',
    relevance_score: 96,
    time_limit_seconds: 150,
    behavioral_criteria: {
      competency: 'Company Knowledge & Genuine Career Intent',
      positive_indicators: [
        'Demonstrates specific research into the company’s engineering culture, core products, or open-source contributions',
        'Articulates realistic learning milestones for the first 12-24 months',
        'Connects personal technical interests to the company’s domain challenges'
      ],
      negative_indicators: [
        'Gives generic flattery that could apply to any software firm',
        'Focuses solely on salary, perks, or corporate prestige',
        'Has zero knowledge of the company’s products or business scale'
      ]
    },
    what_we_look_for: 'Authentic passion, granular company research, and coherent career growth trajectory.'
  },
  {
    id: 'hr-bank-05',
    canonical_title: 'STAR: Going Above and Beyond the Call of Duty',
    question_text: 'Give an example of a project where you went significantly beyond the formal job requirements or project scope to deliver an exceptional result for users, customers, or teammates.',
    round: 'HR & Behavioral',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 94,
    time_limit_seconds: 180,
    behavioral_criteria: {
      competency: 'Initiative & Customer Obsession',
      positive_indicators: [
        'Identifies an unaddressed user friction point or technical debt and solves it voluntarily',
        'Invests effort in comprehensive documentation, test suites, or developer tooling that helps the broader team',
        'Shows genuine pride in craftsmanship and user empathy'
      ],
      negative_indicators: [
        'Displays "that’s not my job" mindset',
        'Over-engineers side pet projects while missing core sprint deliverables',
        'Exaggerates minor routine tasks as heroic feats'
      ]
    },
    what_we_look_for: 'Intrinsic motivation, attention to developer/user experience, and proactive ownership.'
  },
  {
    id: 'hr-bank-06',
    canonical_title: 'STAR: Managing Multiple Competing Deadlines under Pressure',
    question_text: 'How do you prioritize your work when faced with multiple urgent tasks or overlapping deadlines from different stakeholders? Walk me through a real instance where you had to make difficult trade-offs.',
    round: 'HR & Behavioral',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 93,
    time_limit_seconds: 180,
    behavioral_criteria: {
      competency: 'Time Management & Transparent Prioritization',
      positive_indicators: [
        'Uses structured prioritization frameworks (Eisenhower Matrix, MoSCoW, impact vs effort)',
        'Communicates proactively with stakeholders before deadlines slip, negotiating adjusted timelines',
        'Maintains calm analytical focus under tight deadlines'
      ],
      negative_indicators: [
        'Says yes to everything without capacity and fails to deliver',
        'Panics and works in an erratic, uncoordinated manner',
        'Ghosting stakeholders until after a deadline has already passed'
      ]
    },
    what_we_look_for: 'Systematic triage methodology, stakeholder expectation management, and graceful pressure handling.'
  },
  {
    id: 'hr-bank-07',
    canonical_title: 'STAR: Receiving and Acting on Critical Constructive Feedback',
    question_text: 'Tell me about the toughest critical feedback you have ever received regarding your technical work, design approach, or communication. How did you react in the moment, and what specific steps did you take to improve?',
    round: 'HR & Behavioral',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 95,
    time_limit_seconds: 180,
    behavioral_criteria: {
      competency: 'Growth Mindset & Receptiveness to Coaching',
      positive_indicators: [
        'Listens without defensiveness, asking clarifying questions to understand the root issue',
        'Formulates a concrete action plan to practice the identified growth area',
        'Proactively solicits follow-up feedback months later to measure improvement'
      ],
      negative_indicators: [
        'Dismisses feedback as unfair, political, or irrelevant',
        'Becomes visibly emotional or passive-aggressive',
        'Claims they have never received any critical feedback'
      ]
    },
    what_we_look_for: 'Humility, self-awareness, active reflection, and demonstrated behavior change.'
  },
  {
    id: 'hr-bank-08',
    canonical_title: 'STAR: Leading without Formal Authority',
    question_text: 'Describe an occasion where you had to lead an initiative, drive consensus, or rally a group of peers when you had no formal managerial title or authority over them.',
    round: 'HR & Behavioral',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Hard',
    relevance_score: 94,
    time_limit_seconds: 180,
    behavioral_criteria: {
      competency: 'Influence & Collaborative Leadership',
      positive_indicators: [
        'Leads by example through technical contribution, transparency, and preparation',
        'Aligns teammates around shared goals rather than issuing directives',
        'Publicly celebrates and credits peer contributions'
      ],
      negative_indicators: [
        'Tries to dictate or coerce peers through arrogance',
        'Gives up if peers do not immediately follow suggestions',
        'Takes personal credit for team effort'
      ]
    },
    what_we_look_for: 'Peer influence, empathy, building buy-in through reasoned argument and shared purpose.'
  },
  {
    id: 'hr-bank-09',
    canonical_title: 'STAR: Navigating an Ethical Dilemma in Engineering',
    question_text: 'Have you ever encountered a situation where you noticed a potential safety concern, quality defect, data risk, or ethical shortcut in a design or process that others were willing to overlook to hit a deadline? How did you respond?',
    round: 'HR & Behavioral',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Hard',
    relevance_score: 96,
    time_limit_seconds: 180,
    behavioral_criteria: {
      competency: 'Integrity & Engineering Ethics',
      positive_indicators: [
        'Refuses to silently compromise security or user safety for convenience',
        'Articulates risk in clear terms of customer trust, financial liability, and brand reputation',
        'Collaborates on pragmatic remediation options that minimize launch delays'
      ],
      negative_indicators: [
        'Shrugs off serious vulnerabilities because "management said so"',
        'Displays disregard for user data privacy or regulatory compliance',
        'Lacks moral courage to speak up when risks are evident'
      ]
    },
    what_we_look_for: 'Moral integrity, risk assessment, professional responsibility, and constructive problem-solving.'
  },
  {
    id: 'hr-bank-10',
    canonical_title: 'Self-Reflection: Greatest Technical Strength and Development Area',
    question_text: 'What do you consider your greatest technical strength, and what is the single biggest technical competency you are actively working to develop over the next six months?',
    round: 'HR & Behavioral',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Easy',
    relevance_score: 92,
    time_limit_seconds: 150,
    behavioral_criteria: {
      competency: 'Self-Awareness & Continuous Learning',
      positive_indicators: [
        'Demonstrates genuine self-assessment with specific examples of strength application',
        'Names a real development area rather than a disguised humble-brag (e.g. "I work too hard")',
        'Details specific courses, open-source projects, or textbooks currently being studied to bridge the gap'
      ],
      negative_indicators: [
        'Claims to be proficient at everything without weaknesses',
        'Lists a weakness critical to basic day-to-day execution without any improvement plan',
        'Displays lack of ongoing curiosity or reading habits'
      ]
    },
    what_we_look_for: 'Honest vulnerability, clear action plan for self-improvement, and intellectual curiosity.'
  }
];

// ── ROUND 5: PROJECT & RESUME DEEP DIVE BANK ────────────────────────────────
export const PROJECT_RESUME_BANK: CuratedQuestionDefinition[] = [
  {
    id: 'proj-bank-01',
    canonical_title: 'System Architecture & Component Decoupling Deep Dive',
    question_text: 'Walk me through the high-level architecture of the most technically complex project listed on your resume. Why did you choose the specific database, backend framework, and communication protocols (REST, WebSockets, or gRPC) over alternatives?',
    round: 'Project & Resume Deep Dive',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Hard',
    relevance_score: 98,
    time_limit_seconds: 240,
    what_we_look_for: 'Ability to explain system boundaries, justify technology trade-offs with concrete metrics (latency, schema flexibility, developer velocity), and defend design choices.',
    expected_points: [
      'Clear diagrammatic explanation of components (client, gateway, services, database, cache)',
      'Specific trade-offs weighed (e.g. PostgreSQL ACID vs MongoDB document model)',
      'Handling synchronous vs asynchronous workloads'
    ]
  },
  {
    id: 'proj-bank-02',
    canonical_title: 'Database Schema Design & Query Performance Optimization',
    question_text: 'In your flagship project, how did you design the database schema to ensure referential integrity and query efficiency? Have you analyzed slow queries using `EXPLAIN ANALYZE` or configured composite indexes? Walk me through a bottleneck you identified and resolved.',
    round: 'Project & Resume Deep Dive',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 96,
    time_limit_seconds: 200,
    what_we_look_for: 'Grounded understanding of indexing strategies (B-Trees), N+1 query antipatterns in ORMs, foreign key cascading, and database query cost analysis.',
    expected_points: [
      'Relational normalization vs intentional denormalization for read speed',
      'Index selection based on query cardinality and WHERE/ORDER BY clauses',
      'Use of connection pooling (e.g. PgBouncer) and transaction isolation levels'
    ]
  },
  {
    id: 'proj-bank-03',
    canonical_title: 'Handling High Concurrency & Race Conditions',
    question_text: 'Imagine your project experiences a sudden 100x spike in concurrent user traffic. Where would your application fail first (database connection limits, CPU throttling, memory leaks, or network I/O)? How would you implement rate limiting, caching, and horizontal autoscaling to withstand this load?',
    round: 'Project & Resume Deep Dive',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Hard',
    relevance_score: 97,
    time_limit_seconds: 240,
    what_we_look_for: 'Realistic capacity planning, identifying single points of failure (SPOF), Redis caching strategies (cache-aside, TTL, stampede prevention), and token bucket rate limiters.',
    expected_points: [
      'Identifying database connection pool exhaustion as first wall',
      'Applying stateless service tier design to enable horizontal pod autoscaling',
      'Redis distributed caching and asynchronous queue offloading (Celery, BullMQ, Kafka)'
    ]
  },
  {
    id: 'proj-bank-04',
    canonical_title: 'Authentication, Authorization & Security Hardening',
    question_text: 'How did you secure user authentication and session management in your project? How do you safeguard against Cross-Site Scripting (XSS), Cross-Site Request Forgery (CSRF), and SQL Injection attacks? What claims are encoded in your JWTs, and how do you handle token revocation?',
    round: 'Project & Resume Deep Dive',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 95,
    time_limit_seconds: 200,
    what_we_look_for: 'Defense-in-depth security awareness, httpOnly SameSite cookies vs localStorage for JWT storage, parameterized queries, and role-based access control (RBAC).',
    expected_points: [
      'Token lifecycle: Short-lived access tokens (15m) + secure httpOnly refresh tokens',
      'Sanitization and parameterized query enforcement',
      'CORS policies and security response headers (CSP, HSTS)'
    ]
  },
  {
    id: 'proj-bank-05',
    canonical_title: 'Failure Recovery, Graceful Degradation & Error Handling',
    question_text: 'What happens in your application when an external downstream dependency (such as a third-party payment gateway, external API, or email service) experiences an outage or high latency? How do you implement circuit breakers, retries with exponential backoff, and idempotent endpoints?',
    round: 'Project & Resume Deep Dive',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Hard',
    relevance_score: 96,
    time_limit_seconds: 200,
    what_we_look_for: 'Resilience engineering, circuit breaker pattern (Netflix Hystrix / Resilience4j concepts), exponential backoff with jitter, and database transaction rollbacks.',
    expected_points: [
      'Circuit breaker states (Closed, Open, Half-Open)',
      'Idempotency keys for payment and mutating transactions',
      'Dead-letter queues for unprocessable asynchronous messages'
    ]
  },
  {
    id: 'proj-bank-06',
    canonical_title: 'Automated Testing Strategy & CI/CD Pipeline Deployment',
    question_text: 'What was your automated testing strategy across unit, integration, and end-to-end levels for this project? How did you structure your CI/CD pipeline (e.g. GitHub Actions), and how did you verify database schema migrations during zero-downtime deployments?',
    round: 'Project & Resume Deep Dive',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 94,
    time_limit_seconds: 180,
    what_we_look_for: 'Testing pyramid comprehension, mocking external dependencies, linting/static analysis gates, and phased migration strategies (expand-contract pattern).',
    expected_points: [
      'Unit testing pure business logic vs integration testing with containerized databases (Testcontainers)',
      'Automated pull request validation pipelines',
      'Backward-compatible database schema migrations'
    ]
  },
  {
    id: 'proj-bank-07',
    canonical_title: 'Production Observability: Metrics, Logging & Distributed Tracing',
    question_text: 'If a user reports that an action in your application is intermittently failing with a 500 error in production, how would you diagnose the problem? What structured logging, metric dashboards, and correlation IDs did you establish to monitor application health?',
    round: 'Project & Resume Deep Dive',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 93,
    time_limit_seconds: 180,
    what_we_look_for: 'Root-cause troubleshooting methodology, structured JSON logging, correlation IDs passing across service boundaries, and RED metrics (Rate, Errors, Duration).',
    expected_points: [
      'Propagation of X-Correlation-ID / TraceID through headers',
      'Centralized log aggregation (ELK, CloudWatch, Datadog)',
      'Alerting thresholds and synthetic health check probes'
    ]
  },
  {
    id: 'proj-bank-08',
    canonical_title: 'Technical Debt & Architectural Refactoring Decisions',
    question_text: 'Looking back at the project codebase today, what is the single biggest technical shortcut or piece of technical debt you accumulated due to time constraints? If given two weeks to refactor it, exactly how would you redesign that subsystem?',
    round: 'Project & Resume Deep Dive',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 95,
    time_limit_seconds: 180,
    what_we_look_for: 'Self-critical engineering analysis, architectural maturity, recognizing code smells, and articulating clean refactoring steps without breaking existing tests.',
    expected_points: [
      'Specific identification of high coupling or monolithic functions',
      'Refactoring towards SOLID principles and clean layer separation',
      'Maintaining test coverage throughout refactoring'
    ]
  },
  {
    id: 'proj-bank-09',
    canonical_title: 'State Management & Asynchronous Data Synchronization',
    question_text: 'How did you handle client-side or distributed state management in your application? If multiple clients update shared data simultaneously, how do you prevent stale state overwrites (optimistic locking vs pessimistic locking)?',
    round: 'Project & Resume Deep Dive',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Hard',
    relevance_score: 94,
    time_limit_seconds: 200,
    what_we_look_for: 'Understanding optimistic locking with version columns (`WHERE version = current_version`), React state batching, and WebSocket real-time updates.',
    expected_points: [
      'Optimistic locking for high-read low-conflict environments',
      'Server-Sent Events (SSE) or WebSockets for pushing real-time sync events',
      'Client-side optimistic UI updates with rollback on server failure'
    ]
  },
  {
    id: 'proj-bank-10',
    canonical_title: 'Project Business Impact & Empirical Performance Metrics',
    question_text: 'What quantifiable business, performance, or user metrics did your project achieve? For instance, what was the measured reduction in API latency, memory footprint, bundle size, or time spent by users completing a key workflow?',
    round: 'Project & Resume Deep Dive',
    category: 'QUESTION_BANK',
    confidence: 'high',
    difficulty: 'Medium',
    relevance_score: 96,
    time_limit_seconds: 180,
    what_we_look_for: 'Focus on business value and empirical measurement over vague qualitative claims. Ability to discuss Lighthouse audits, p95/p99 latency numbers, and server resource reduction.',
    expected_points: [
      'Measured p95 response time before and after optimization',
      'Concrete user adoption or throughput numbers',
      'Engineering investment tied to tangible business or operational outcomes'
    ]
  }
];

/**
 * Retrieve curated question bank items for a specific interview round.
 */
export function getCuratedQuestionsForRound(roundName: string): CuratedQuestionDefinition[] {
  const norm = (roundName || '').toLowerCase().trim();
  if (norm.includes('gd') || norm.includes('group discussion') || norm.includes('debate')) {
    return GROUP_DISCUSSION_BANK;
  }
  if (norm.includes('aptitude') || norm.includes('quant') || norm.includes('logical') || norm.includes('reasoning') || norm.includes('verbal')) {
    return APTITUDE_BANK;
  }
  if (norm.includes('coding') || norm.includes('dsa') || norm.includes('technical') || norm.includes('online assessment') || norm.includes('oa')) {
    return CODING_TECHNICAL_BANK;
  }
  if (norm.includes('hr') || norm.includes('behavioral') || norm.includes('leadership') || norm.includes('managerial') || norm.includes('cultural')) {
    return HR_BEHAVIORAL_BANK;
  }
  if (norm.includes('project') || norm.includes('resume') || norm.includes('deep dive')) {
    return PROJECT_RESUME_BANK;
  }
  return [];
}
