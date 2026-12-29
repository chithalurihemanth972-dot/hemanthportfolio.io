// What Hemanth says out loud, in his own recorded voice. scripts/bake-voice.mjs turns each line into public/voice/<name>.mp3.
// text is also the caption. read: how to say it, where that differs from how it is written. Only facts from portfolio.js.
// A name that is a page is spoken once when that page opens; tour-N is spoken at each stop of the tour.
export const LINES = {
  home: { text: 'I’m Hemanth. I build AI that can see. Stay close, and I’ll show you my work.' },
  clinexus: { text: 'CLINEXUS won second prize at EPOCH ZERO. It reads ten years of medical papers and warns the doctor when two of them clash.', read: 'Clinexus won second prize at Epoch Zero. It reads ten years of medical papers, and warns the doctor when two of them clash.' },
  shieldcv: { text: 'ShieldCV checks whether an AI was poisoned. It audits the data, the model and the logs, and signs what it finds.', read: 'Shield C V checks whether an AI was poisoned. It audits the data, the model and the logs, and signs what it finds.' },
  secureverify: { text: 'SecureVerify won third prize at LaunchpadX. It looks for tampering on ID cards, and keeps the evidence.', read: 'Secure Verify won third prize at Launchpad X. It looks for tampering on I D cards, and keeps the evidence.' },
  agnirakshak: { text: 'AgniRakshak won third prize at the Charge hackathon and a silver medal at INEX. It finds a fire and puts it out by itself.', read: 'Agni Rakshak won third prize at the Charge hackathon, and a silver medal at Inex. It finds a fire, and puts it out by itself.' },
  'line-follower': { text: 'My team built this robot during RoboAuto and won third prize. It follows a path on its own.', read: 'My team built this robot during Robo Auto, and won third prize. It follows a path on its own.' },
  achievements: { text: 'Four hackathon prizes and a silver medal. Take one down and see what won it.' },
  contact: { text: 'End of the road, and the line still works. Tell me where you need me.' },
  'tour-0': { text: 'I’m Hemanth, a B.Tech AI student in Hyderabad. I build AI that can see. Here is my best work.', read: 'I’m Hemanth, a B Tech AI student in Hyderabad. I build AI that can see. Here is my best work.' },
  'tour-1': { text: 'CLINEXUS turns ten years of medical papers into one timeline. It found all 56 dangers we planted, and won second prize.', read: 'Clinexus turns ten years of medical papers into one timeline. It found all fifty six dangers we planted, and won second prize.' },
  'tour-2': { text: 'ShieldCV catches poisoned AI. It checks the data, the model and the logs for tampering.', read: 'Shield C V catches poisoned AI. It checks the data, the model and the logs for tampering.' },
  'tour-3': { text: 'SecureVerify looks for tampering on ID cards. It won third prize at a 24-hour hackathon.', read: 'Secure Verify looks for tampering on I D cards. It won third prize at a twenty four hour hackathon.' },
  'tour-4': { text: 'AgniRakshak detects a fire and puts it out by itself. Third prize at Charge, and a silver medal at INEX.', read: 'Agni Rakshak detects a fire, and puts it out by itself. Third prize at Charge, and a silver medal at Inex.' },
  'tour-5': { text: 'I also organised HackFusion, a 12-hour hackathon, and built its website.', read: 'I also organised Hack Fusion, a twelve hour hackathon, and built its website.' },
  'tour-6': { text: 'I’m open to software engineer and computer vision engineer roles. Tell me where you need me.' },
}
