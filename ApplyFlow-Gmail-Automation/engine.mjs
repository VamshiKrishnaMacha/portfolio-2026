function address(value="") {
  const s=value.trim();
  const m=s.match(/<([^<>]+)>\s*$/);
  const a=(m?m[1]:s).trim().toLowerCase();
  return /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(a)?a:"";
}

function classify(mail, profile) {
  const sender=address(mail.from), reply=mail.replyTo?address(mail.replyTo):sender;
  const subject=String(mail.subject||"").replace(/[\r\n]/g," ").slice(0,200);
  const body=String(mail.body||"").slice(0,40000);
  const text=(subject+" "+body).toLowerCase();
  const skills=[...new Set(profile.skills.map(s=>s.trim().toLowerCase()).filter(Boolean))];
  const words=s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  const matched=skills.filter(s=>new RegExp("(^|[^a-z0-9])"+words(s)+"($|[^a-z0-9])","i").test(text));
  const role=profile.roles.some(r=>r.trim()&&text.includes(r.trim().toLowerCase()));
  const request=/\b(?:reply to this email|reply with your (?:cv|resume|résumé)|send (?:us |me )?your (?:cv|resume|résumé) (?:by reply|in reply|to this email))\b/i.test(body);
  const unsafe=!sender||sender!==reply||/(?:no[-_.]?reply|do[-_.]?not[-_.]?reply|mailer-daemon|postmaster)/i.test(sender.split("@")[0])||/\b(?:application fee|registration fee|pay to apply|bank details|password|otp|one.time password|do not reply|unsubscribe|automated notification|position (?:is |has been )?closed|no longer accepting)\b/i.test(body);
  const score=skills.length?Math.round(100*matched.length/skills.length):0;
  const eligible=!unsafe&&request&&role&&score>=profile.threshold;
  return {id:String(mail.id),thread:String(mail.thread||mail.id),sender,subject,score,matched,eligible,reason:unsafe?"Unsafe or automated sender":!request?"No explicit email application request":!role?"Outside target roles":score<profile.threshold?"Below match threshold":"Role and skills matched",received:Number(mail.received)||0,status:eligible?"review":"blocked"};
}

function gate(job,jobs,profile,now=Date.now()) {
  if(job.status!=="review"||!job.eligible) return "Not eligible or already processed";
  if(!profile.trustedSenders.map(address).includes(job.sender)) return "Sender is not on the trusted list";
  if(job.received<now-7*86400000||job.received>now+300000) return "Message is outside the seven-day window";
  const attempts=jobs.filter(j=>["sent","simulated","uncertain"].includes(j.status));
  if(attempts.some(j=>j.thread===job.thread||j.sender===job.sender&&j.subject.toLowerCase()===job.subject.toLowerCase())) return "Duplicate application";
  if(attempts.some(j=>j.sender===job.sender&&j.attemptedAt>now-7*86400000)) return "Sender cooldown (7 days)";
  if(attempts.filter(j=>j.attemptedAt>now-86400000).length>=Math.min(3,profile.dailyLimit)) return "Rolling 24-hour limit reached";
  return "";
}

function draft(job,profile) {
  return "Hello,\n\nThank you for sharing the opportunity. I would like to apply for the role described in your email. My relevant skills include "+job.matched.join(", ")+". Please find my resume attached for your consideration.\n\nI would welcome the opportunity to discuss how my background fits your requirements.\n\nBest regards,\n"+profile.name;
}

function demoMail(now=Date.now()) {
  return [
    {id:"demo-1",thread:"demo-1",from:"Hiring Team <careers@example.com>",subject:"AI Engineer opportunity",body:"We are hiring an AI Engineer with Python, SQL, Docker and machine learning. Please reply with your resume.",received:now},
    {id:"demo-2",thread:"demo-2",from:"Data Team <data@example.com>",subject:"Data Engineer opportunity",body:"Data Engineer with Python, SQL and Docker. Please reply to this email.",received:now},
    {id:"demo-3",thread:"demo-3",from:"no-reply@example.com",subject:"AI Engineer job alert",body:"Python, SQL, Docker, machine learning. Apply via our website. Do not reply.",received:now},
    {id:"demo-4",thread:"demo-4",from:"unknown@example.com",subject:"AI Engineer urgent hiring",body:"Python, SQL, Docker, machine learning. Reply with your resume. Registration fee required.",received:now},
    {id:"demo-5",thread:"demo-5",from:"other@example.com",subject:"AI Engineer opportunity",body:"Python, SQL, Docker, machine learning. Reply with your resume.",received:now}
  ];
}

const demoProfile = {
  "name": "Demo Candidate",
  "roles": [
    "AI Engineer",
    "Data Engineer"
  ],
  "skills": [
    "Python",
    "SQL",
    "Docker",
    "machine learning"
  ],
  "threshold": 75,
  "trustedSenders": [
    "careers@example.com",
    "data@example.com"
  ],
  "dailyLimit": 3,
  "autoSend": false,
  "live": false,
  "resumePath": "resume.pdf"
};
export {address,classify,gate,draft,demoMail,demoProfile};
