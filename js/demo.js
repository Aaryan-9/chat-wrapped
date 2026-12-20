// Generates a realistic fake WhatsApp export (Android format) for the "Try a demo" button.
// Seeded so the demo is identical for everyone.

function rng(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PEOPLE = [
  { name: 'Rahul Sharma', w: 22 },
  { name: 'Priya', w: 19 },
  { name: 'Sneha Kapoor', w: 15 },
  { name: 'Zoya', w: 14 },
  { name: 'Kabir', w: 10 },
  { name: 'Dev', w: 9 },
  { name: 'Aman Verma', w: 1.2 },
];

const GENERAL = [
  'bro where are you', "who's coming tonight?", 'bhai kal ka plan kya hai', "i'm so done with this week",
  'send pics', 'goa plan final karo yaar', "let's order pizza 🍕", 'kitne baje?', 'who ate my maggi',
  'on my way', '5 min', 'traffic is insane today', 'bhai seriously?', 'wait what', 'no way', 'ye dekho',
  'guys check this', "i'm outside", 'reached?', 'call karo', 'kal milte hai', 'brooo', 'chai pe chalein? ☕',
  'movie tonight?', "who's free sunday?", 'this group is dead', 'exam kal hai 💀', 'i need a vacation',
  'goa goa goa 🌴', 'booked the tickets ✈️', 'netflix password kya hai?', 'bhai scene kya hai', 'yaar sach mein',
  'kaun kaun aa raha hai?', 'pizza or biryani?', 'biryani obviously', 'bhai bhai bhai', 'ok wait', 'kidhar ho sab?',
  'party at my place 🎉', 'who has the charger', 'i was literally sleeping', 'okay fine', 'sahi hai',
  'goa me kaun drive karega?', 'scene on hai', 'ye kab hua?', 'what time is the match?', 'india jeet gaya 🔥🔥',
  'yaar kal office hai', 'chalo bye', 'good night guys', 'tum log pagal ho', 'where is everyone?', 'bhai link bhej',
];
const RAHUL = ['brooo', 'bhai', 'yo', 'guys??', 'koi hai?', 'bhai sun', 'bro wake up', 'kya kar rahe ho sab',
  'mujhe neend nahi aa rahi', '3am thoughts: why is maggi so good', 'bhai urgent', 'hello?', 'ooo', 'bhai ye dekh 🔥',
  'reply karo', 'goa plan??', 'bro', 'scene kya hai', 'sab so gaye kya', 'bhai bhai bhai'];
const SNEHA = ["why does rahul text like he's paying per message", 'my bank balance after goa: 🫠',
  'plot twist: aman exists', "i'm not lazy i'm on energy saving mode", 'kabir just sent a whole novel again',
  'dev said ok. stop the press.', "rahul's sleep schedule is a crime scene", 'me pretending to study 📚👀',
  'zoya deleted that so fast lmao', "my diet starts tomorrow (it's been 4 years)", 'group project = me doing everything',
  'priya replied before i even hit send', 'breaking news: someone booked something', 'i am the main character today'];
const LAUGHS = ['😂😂😂', 'hahahaha', 'lmaooo', '💀💀', 'HAHAHA dead', '😭😭😭', 'hahaha 😂', '🤣🤣', 'lmao stop', 'dead 💀'];
const PRIYA = ['love you guys ❤️', 'miss you all 🥹', 'so cute 🥰', 'haan main aa rahi hu', 'awww ❤️❤️', 'yes!!',
  'on it', 'done ✅', 'reached ❤️', 'hii', 'sending now', 'omg yes', 'take care ❤️', 'best day ever 🥹'];
const KABIR = [
  "okay so hear me out, if we leave on friday night we avoid the traffic completely and we can still reach by morning, plus hotels are cheaper on sunday so we save like 2k each",
  "i've been thinking about this a lot and honestly i think we should all just take a proper break this year, like actually go somewhere for a week and not check emails at all",
  "the movie was fine but the second half dragged so much, the whole subplot with the brother made no sense and the ending felt rushed tbh",
  "just so everyone knows the total for the trip came to 42k, split seven ways that's 6k each, please send by sunday so i can close the booking",
  "long day. office was chaos, the client changed everything again, and then the metro broke down so i walked half the way home",
  "here's the plan: we meet at 7, grab food near the station, catch the 9 o'clock show, and then whoever is driving drops the others",
];
const DEV = ['ok', 'hmm', 'k', 'haan', '👍', 'good morning', 'ok', 'hmm', 'fine', 'gm', 'cool', 'ok bye', 'acha'];
const ZOYA = ['<Media omitted>', '<Media omitted>', 'look at this 😂', '<Media omitted>', 'this is literally us',
  'saw this and thought of you guys', '<Media omitted>', 'new meme just dropped', 'sticker war?'];
const AMAN = ['hi guys', 'kya hua?', 'happy birthday 🎉', 'sorry was busy', 'count me in'];

function pick(r, arr) { return arr[Math.floor(r() * arr.length)]; }
function pickW(r, items, weights) {
  let t = 0; for (const w of weights) t += w;
  let x = r() * t;
  for (let i = 0; i < items.length; i++) { x -= weights[i]; if (x <= 0) return items[i]; }
  return items[items.length - 1];
}

const HOUR_W = [2.2, 1.6, 1.0, 0.6, 0.2, 0.2, 0.4, 0.9, 1.4, 1.6, 1.8, 2, 2.4, 2.4, 2, 2, 2.3, 2.6, 3, 3.5, 4.2, 4.8, 5.2, 4.6];

const pad = (n) => String(n).padStart(2, '0');
function stamp(d) {
  let h = d.getHours();
  const ap = h >= 12 ? 'pm' : 'am';
  h = h % 12 || 12;
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${String(d.getFullYear()).slice(-2)}, ${h}:${pad(d.getMinutes())} ${ap}`;
}

export function generateDemoChat(year, until = new Date()) {
  const r = rng(2026);
  const lines = [];
  const groupName = 'Goa Trip Gang 🌴';
  const start = new Date(year, 0, 1);
  lines.push(`${stamp(start)} - Messages and calls are end-to-end encrypted. Only people in this chat can read, listen to, or share them. Learn more.`);
  lines.push(`${stamp(start)} - Rahul Sharma created group "${groupName}"`);
  lines.push(`${stamp(start)} - Rahul Sharma added Priya, Sneha Kapoor, Zoya, Kabir, Dev, Aman Verma`);

  const end = new Date(Math.min(new Date(year, 11, 31, 23, 59).getTime(), until.getTime()));
  const names = PEOPLE.map((p) => p.name);
  const spikes = { '2-14': 3.2, '3-7': 2.4, '3-8': 2.6, '3-14': 3.6, '6-21': 2.2, '8-15': 2, '10-31': 2.2, '11-1': 2.8, '12-20': 1.6 };

  for (let day = new Date(start); day <= end; day.setDate(day.getDate() + 1)) {
    const wd = day.getDay();
    const spike = spikes[`${day.getMonth() + 1}-${day.getDate()}`] || 1;
    if (spike === 1 && r() < 0.06) continue; // quiet day
    let sessions = Math.round((1.5 + r() * 3.5 + (wd === 0 || wd === 6 ? 1.5 : 0)) * spike);
    for (let s = 0; s < sessions; s++) {
      const hour = pickW(r, [...Array(24).keys()], HOUR_W);
      let t = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, Math.floor(r() * 60), Math.floor(r() * 60));
      const len = Math.floor(4 + r() * 26 * (spike > 1 ? 1.6 : 1));
      let prev = null;
      for (let i = 0; i < len; i++) {
        const night = t.getHours() < 5;
        const morning = t.getHours() >= 5 && t.getHours() < 9;
        let author;
        if (prev === 'Sneha Kapoor' && r() < 0.55) author = pickW(r, names.filter((n) => n !== 'Sneha Kapoor'), [6, 5, 0, 4, 2, 2, 0.3]);
        else if (prev && r() < 0.1) author = prev;
        else {
          const ws = PEOPLE.map((p) => {
            let w = p.w;
            if (night && p.name === 'Rahul Sharma') w *= 3;
            if (night && p.name === 'Dev') w *= 0.2;
            if (morning && p.name === 'Dev') w *= 6;
            if (i === len - 1 && p.name === 'Kabir') w *= 6;
            return w;
          });
          author = pickW(r, names, ws);
        }
        let text;
        const laughNow = prev === 'Sneha Kapoor' && author !== 'Sneha Kapoor' && r() < 0.8;
        if (laughNow) text = pick(r, LAUGHS);
        else if (author === 'Rahul Sharma') text = r() < 0.55 ? pick(r, RAHUL) : pick(r, GENERAL);
        else if (author === 'Sneha Kapoor') text = r() < 0.6 ? pick(r, SNEHA) : pick(r, GENERAL);
        else if (author === 'Priya') text = r() < 0.55 ? pick(r, PRIYA) : pick(r, GENERAL);
        else if (author === 'Kabir') text = r() < 0.6 ? pick(r, KABIR) : pick(r, GENERAL);
        else if (author === 'Dev') text = r() < 0.7 ? pick(r, DEV) : pick(r, GENERAL);
        else if (author === 'Zoya') text = r() < 0.08 ? 'This message was deleted' : r() < 0.55 ? pick(r, ZOYA) : pick(r, GENERAL);
        else text = pick(r, AMAN);
        if (author === 'Kabir' && r() < 0.15) text += '\nalso\nlet me know asap';

        lines.push(`${stamp(t)} - ${author}: ${text}`);
        // Rahul double-texts
        if (author === 'Rahul Sharma' && r() < 0.1) {
          const burst = 2 + Math.floor(r() * 4);
          for (let b = 0; b < burst; b++) {
            t = new Date(t.getTime() + (5 + r() * 40) * 1000);
            lines.push(`${stamp(t)} - Rahul Sharma: ${pick(r, RAHUL)}`);
          }
        }
        prev = author;
        const nextFast = r() < 0.5;
        t = new Date(t.getTime() + (nextFast ? 8 + r() * 50 : 40 + r() * 400) * 1000);
        if (t > end) break;
      }
    }
  }
  return { text: lines.join('\n'), filename: `WhatsApp Chat with ${groupName}.txt` };
}
