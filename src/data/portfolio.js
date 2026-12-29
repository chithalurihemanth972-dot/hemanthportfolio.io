// Every fact on the site lives here. Sources: LinkedIn profile, GitHub READMEs, and Hemanth (hackathon prizes, 29 December 2026).
// Do not add numbers or claims that those sources do not back up.

export const person = {
  name: 'Chithaluri Hemanth',
  role: 'AI and computer vision developer',
  place: 'Hyderabad, India',
  intro:
    'I’m Hemanth, a B.Tech AI student in Hyderabad. I build computer vision and AI systems that show their evidence, from medical records to model security.',
  about: [
    'I like problems where software has to deal with the real world: scanned hospital papers, poisoned training data, a camera that has to know who is at the door. I pick up what the problem needs, get a working prototype running, then test it honestly.',
    'I have taken part in more than ten hackathons and organised one, HackFusion. I also gave my first technical workshop as main speaker, on edge AI and computer vision, at KITS Warangal.',
  ],
  openTo: 'Open to software engineer and computer vision engineer roles.',
  linkedin: 'https://www.linkedin.com/in/chithaluri-hemanth/',
  github: 'https://github.com/chithalurihemanth972-dot',
  // Set to a public address, e.g. 'name@example.com', and the email link appears everywhere.
  email: 'chithalurihemanth972@gmail.com',
  // Put a PDF in /public and set e.g. '/hemanth-resume.pdf' to replace the built-in resume page.
  resumePdf: null,
}

export const education = [
  {
    title: 'B.Tech, Artificial Intelligence',
    org: 'Sreenidhi Institute of Science and Technology, Hyderabad',
  },
]

export const hackfusion = {
  name: 'HackFusion 2026',
  role: 'Organiser',
  detail: 'A 12-hour online hackathon with software and hardware tracks, presented by Kprojectxx on 4 October 2026. I organised it and built its website.',
  url: 'https://hackfusion-io.vercel.app',
}

// build: the project page that shows it. mark and tag: what is stamped on the medal or badge. kind: its metal.
export const achievements = [
  { title: '2nd prize, EPOCH ZERO hackathon', kind: 'silver', mark: '2nd', tag: 'EPOCH ZERO', detail: 'For CLINEXUS, with Ravan Vadla and Keshav Kondepu.', build: 'clinexus' },
  { title: '3rd prize, Charge hackathon', kind: 'bronze', mark: '3rd', tag: 'Charge', detail: 'For AgniRakshak, a fire detection and autonomous suppression system.', build: 'agnirakshak' },
  { title: '3rd prize, LaunchpadX 24-hour hackathon', kind: 'bronze', mark: '3rd', tag: 'LaunchpadX', detail: 'For SecureVerify, an identity document verification system.', build: 'secureverify' },
  { title: '3rd prize, RoboAuto Hackathon 2026', kind: 'bronze', mark: '3rd', tag: 'RoboAuto', detail: 'For a line-follower robot. Run by the IEEE Student Branch at VJIT.', build: 'line-follower' },
  { title: 'Silver medal, INEX 2026', kind: 'silver', mark: 'Silver', tag: 'INEX 2026', detail: 'For AgniRakshak.', build: 'agnirakshak' },
  { title: 'Workshop speaker, KITS Warangal', kind: 'badge', mark: 'Speaker', tag: 'KITS Warangal', detail: 'Edge AI, computer vision and machine learning, with ESP32-C3 experiments.' },
  { title: 'NVIDIA 6G Developer Program', kind: 'badge', mark: 'Member', tag: 'NVIDIA 6G', detail: 'Member.' },
]

export const roles = [
  {
    title: 'Software intern',
    org: 'Team Kprojectxx',
    when: 'Aug 2026 to present',
    detail: 'Robotics and computer vision prototypes, including an autonomous line follower and an ESP32-CAM rescue rover.',
  },
  {
    title: 'IIC ambassador, IPR and technology transfer',
    org: 'Sreenidhi Ascend',
    when: 'Aug 2026 to present',
    detail: 'Helping students understand intellectual property and how research becomes a product.',
  },
  {
    title: 'Artificial intelligence intern',
    org: 'InAmigos Foundation',
    when: 'Dec 2026',
    detail: 'Remote internship on practical uses of AI.',
  },
]

export const projects = [
  {
    id: 'clinexus',
    name: 'CLINEXUS',
    line: 'Ten years of medical records, readable in five minutes.',
    note: '2nd prize, EPOCH ZERO hackathon',
    problem:
      'A patient’s history is scattered across prescriptions, lab slips and scans from different hospitals. One paper says penicillin allergy; another, years later, prescribes amoxicillin. Neither shows the danger alone.',
    solution:
      'CLINEXUS reads the papers and builds one dated timeline. Every line links to the page and quote it came from, and conflicts are flagged for the doctor, who makes the decision.',
    architecture: [
      ['Read', 'PDF text layer, or OCR for scans'],
      ['Extract', 'Gemini proposes facts, each with a quote'],
      ['Verify', 'A fact is kept only if its quote is on the page'],
      ['Reconstruct', 'Plain Python rules merge, date and compare records'],
      ['Show', 'Role-based timeline, alerts and cited answers'],
    ],
    features: [
      'Alerts for allergy conflicts, drug interactions and repeated tests',
      'Questions about the record answered with sources',
      'Restricted records removed before any model call',
    ],
    proof: '2nd prize, EPOCH ZERO. Found all 56 problems we planted.',
    results: 'On our own synthetic test set of 237 documents: all 56 planted problems found, and 90% of facts recovered (1,247 of 1,385).',
    limits: 'A prototype on synthetic data. OCR is weak on the worst scans, and real handwriting is untested.',
    contribution: 'I designed the backend architecture and built the RAG pipeline and the OCR. Ravan Vadla and Keshav Kondepu were my teammates.',
    tech: ['Python', 'FastAPI', 'PyMuPDF', 'OCR', 'Gemini', 'React', 'TypeScript'],
    github: 'https://github.com/chithalurihemanth972-dot/clinexus',
    demo: 'https://clinexus-dun.vercel.app',
  },
  {
    id: 'shieldcv',
    name: 'ShieldCV',
    line: 'Checks whether a computer vision pipeline can be trusted.',
    note: 'Roboveda hackathon, defence AI track',
    problem:
      'When several teams contribute data and models to one vision system, any of them can slip in poisoned images, a backdoored model or edited inference records.',
    solution:
      'ShieldCV audits the dataset, the model and the inference log separately. It works offline and never retrains or changes a contributed model.',
    architecture: [
      ['Dataset scan', 'FFT ratio, block variance and SVD signatures; two must agree for high confidence'],
      ['Model audit', 'Weight statistics, Neural Cleanse and activation clustering'],
      ['Provenance', 'Ed25519-signed, hash-chained records in SQLite'],
      ['Drift', 'Separates natural change from deliberate tampering'],
      ['Report', 'Signed, with a statement of what could not be checked'],
    ],
    features: [
      'Finds backdoor triggers, flipped labels, duplicate floods and outliers',
      'Catches edited, replayed, deleted and re-signed records',
      'Command line and Streamlit dashboard, no GPU needed',
    ],
    proof: 'Risk score in the demo: 0.990 for the poisoned pipeline, 0.179 for the clean one.',
    results: 'In the repository’s demo, the poisoned pipeline scores 0.990 risk (compromised) and the clean one 0.179 (caution).',
    limits: 'An early prototype. Black-box models get reduced coverage, and small datasets lower the confidence.',
    contribution: 'I maintain the project; every commit in the public repository is from my account.',
    tech: ['Python', 'PyTorch', 'OpenCV', 'SQLite', 'Streamlit', 'Ed25519', 'SHA-256'],
    github: 'https://github.com/chithalurihemanth972-dot/shieldcv',
    demo: null,
  },
  {
    id: 'secureverify',
    name: 'SecureVerify',
    line: 'Checks identity documents for tampering and explains the risk.',
    note: '3rd prize, LaunchpadX 24-hour hackathon. Also known as TrustID Nexus.',
    problem: 'Checking identity documents by hand is slow, and it is hard to spot manipulated ones consistently.',
    solution:
      'SecureVerify brings computer vision, OCR, field validation and face matching into one workflow. It combines the signals into a risk level and keeps the evidence behind it.',
    architecture: [
      ['Check', 'Image quality, then straighten the document'],
      ['Detect', 'A YOLO model finds the document regions'],
      ['Read', 'EasyOCR extracts the fields, and rules validate them'],
      ['Inspect', 'Tamper, recapture and layout signals, plus face matching'],
      ['Decide', 'Signals are weighed into one risk level with a report'],
    ],
    features: [
      'Region detection and OCR field extraction',
      'Tamper signals from lighting, sharpness, layout and number spacing',
      'Face matching against enrolled people',
      'Risk levels from verified to high risk, with the evidence kept',
      'Command line with batch scans and reports',
    ],
    status: {
      built: ['Aadhaar', 'Voter ID'],
      planned: ['Passport', 'Visa', 'Driving licence', 'Permit'],
    },
    proof: '3rd prize, LaunchpadX 24-hour hackathon.',
    results: null,
    limits: 'A prototype for decision support. It does not confirm identity with any government service.',
    contribution: 'I developed the project, and the code is in my GitHub account.',
    tech: ['Python', 'OpenCV', 'YOLO', 'EasyOCR', 'SQLite'],
    github: null,
    githubNote: 'Code available on request.',
    demo: null,
  },
]

// Smaller work. Each one is an object on the lab bench.
export const moreProjects = [
  { id: 'line-follower', name: 'Line-follower robot', note: '3rd prize, RoboAuto Hackathon 2026', detail: 'A robot that tracks a path on its own. My team designed and built it during the hackathon, working on accurate path detection, stability and efficient navigation.' },
  { id: 'face-security', name: 'Face detection security system', note: 'First-year project', detail: 'Recognises registered faces. When it sees an unknown one, it sounds a siren and saves the image for review.', tech: ['Python', 'OpenCV'] },
  { id: 'ocr-pipeline', name: 'ID document OCR pipeline', note: 'Part of the SecureVerify work', detail: 'A YOLO model finds the name, ID number and address on a document. Each region is cropped, converted to greyscale and read with EasyOCR.', tech: ['Python', 'YOLO', 'EasyOCR', 'OpenCV'] },
  { id: 'priorix', name: 'Priorix', note: 'Autonomous AI ticketing system', detail: 'Reads incoming tickets and puts them in order of priority on its own, so the most urgent one is handled first.' },
  { id: 'agnirakshak', name: 'AgniRakshak', note: '3rd prize, Charge hackathon. Silver medal, INEX 2026.', detail: 'Fire detection and autonomous suppression using sensors, machine learning and PLC control.' },
  { id: 'weed-detection', name: 'Weed and obstacle detection', note: 'Open source', detail: 'Live detection of weeds, crops and hazards from a laptop camera.', tech: ['Python', 'YOLOv8', 'OpenCV'], url: 'https://github.com/chithalurihemanth972-dot/weed-obstacle_detector' },
]

// Grouped by where each was used, so no self-graded percentages.
export const skills = [
  { id: 'vision', survival: 'See in the dark', name: 'Vision and machine learning', items: ['Computer vision', 'Machine learning', 'PyTorch', 'OpenCV', 'YOLOv8', 'OCR', 'RAG pipelines'], used: 'Used in CLINEXUS, ShieldCV and SecureVerify' },
  { id: 'software', survival: 'Keep the power on', name: 'Languages and backend', items: ['Python', 'C', 'TypeScript', 'FastAPI', 'PostgreSQL', 'SQLite'], used: 'Used in CLINEXUS, ShieldCV and SecureVerify' },
  { id: 'interface', survival: 'Send a signal', name: 'Interfaces and tools', items: ['React', 'Vite', 'Tailwind CSS', 'Streamlit', 'Git', 'GitHub'], used: 'Used in CLINEXUS, ShieldCV and this site' },
  { id: 'hardware', survival: 'Build from scrap', name: 'Robotics and hardware', items: ['ESP32', 'IoT sensors', 'Robotics', 'Edge AI'], used: 'Used in AgniRakshak, rover prototypes and the line follower' },
]

// The one-minute tour: where the camera goes, one sentence, and what backs it up. Same facts as above, nothing new.
export const TOUR = [
  { name: 'Hello', page: 'home', head: 'I’m Hemanth. I build AI that can see.', text: 'A B.Tech AI student in Hyderabad, working on computer vision, AI security and robotics. Here is my best work in one minute.' },
  { name: 'CLINEXUS', page: 'clinexus', head: 'It found all 56 planted dangers', text: 'CLINEXUS turns ten years of scattered medical papers into one timeline, with the source of every fact. Tested on our own 237 synthetic documents.', prize: '2nd prize, EPOCH ZERO hackathon', go: 'clinexus', label: 'Open CLINEXUS' },
  { name: 'ShieldCV', page: 'shieldcv', head: 'It catches poisoned AI', text: 'ShieldCV checks whether a vision system’s data, model or logs were tampered with. In its demo the poisoned pipeline scores 0.990 risk, the clean one 0.179.', go: 'shieldcv', label: 'Open ShieldCV' },
  { name: 'SecureVerify', page: 'secureverify', head: 'It questions every ID card', text: 'SecureVerify looks for tampering on identity documents, weighs the signals into one risk level and keeps the evidence.', prize: '3rd prize, LaunchpadX 24-hour hackathon', go: 'secureverify', label: 'Open SecureVerify' },
  { name: 'AgniRakshak', page: 'agnirakshak', head: 'It fights fire by itself', text: 'AgniRakshak detects a fire and puts it out, using sensors, machine learning and PLC control.', prize: '3rd prize, Charge hackathon. Silver medal, INEX 2026.', go: 'agnirakshak', label: 'Open AgniRakshak' },
  { name: 'HackFusion', page: 'hackfusion', head: 'I ran a 12-hour hackathon', text: 'I organised HackFusion 2026, with software and hardware tracks, and built its website. I have taken part in more than ten hackathons myself.', go: 'about', label: 'More about me' },
  { name: 'Contact', page: 'contact', head: 'Your team could use me', text: person.openTo },
]
