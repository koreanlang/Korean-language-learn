const CLOUD_SYNC_URL_DEFAULT = "";

// Lokal loqo faylları və emoji konfiqurasiyası
const siteThemeConfig = {
  logoDayFile: "logo-day.png",     // Layihə qovluğundakı gündüz loqosu
  logoNightFile: "logo-night.png", // Layihə qovluğundakı gecə loqosu
  icons: {
    xp: "🔥",
    community: "🏆",
    streak: "🔥",
    xpStat: "⭐",
    learned: "📚",
    tasks: "📝",
    lock: "🔒",
    crown: "👑",
    friends: "👥",
    chat: "💬",
    sound: "🔊",
    avatar: "🐰"
  }
};

const defaultLessons = [
  {
    id: 'elifba',
    title: 'Əlifba',
    desc: `Koreya əlifbası (Hangul) 1443-cü ildə Kral Böyük Seconq tərəfindən oxuyub-yazmağı asanlaşdırmaq məqsədilə yaradılıb. Əlifba cəmi 40 hərfdən ibarətdir: 24 əsas hərf (14 samit, 10 sait) və 16 mürəkkəb hərf (5 qoşa samit, 11 mürəkkəb sait).`,
    cards: ['ㅎ', 'ㅏ', 'ㄴ', 'ㄱ', 'ㄴ', 'ㄷ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅅ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ', 'ㅏ', 'ㅑ', 'ㅓ', 'ㅕ', 'ㅗ', 'ㅛ', 'ㅜ']
  },
  {
    id: 'samitler',
    title: 'Samitlər',
    desc: 'Koreya əlifbasında 14 əsas və 5 qoşa samit mövcuddur: ㄱ (g/k), ㄴ (n), ㄷ (d/t), ㄹ (r/l), ㅁ (m), ㅂ (b/p), ㅅ (s), ㅇ (boş/ng), ㅈ (c), ㅊ (ç), ㅋ (k), ㅌ (t), ㅍ (p), ㅎ (h).',
    cards: ['ㄱ', 'ㄴ', 'ㄷ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅅ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ', 'ㄲ', 'ㄸ', 'ㅃ', 'ㅆ', 'ㅉ']
  },
  {
    id: 'saitler',
    title: 'Saitlər',
    desc: 'Koreya əlifbasında (Hangul) cəmi 21 sait mövcuddur: 10 sadə və 11 mürəkkəb sait (diftong). Sadə saitlər: ㅏ (a), ㅑ (ya), ㅓ (eo), ㅕ (yeo), ㅗ (o), ㅛ (yo), ㅜ (u), ㅠ (yu), ㅡ (ı), ㅣ (i).',
    cards: ['ㅏ', 'ㅑ', 'ㅓ', 'ㅕ', 'ㅗ', 'ㅛ', 'ㅜ', 'ㅠ', 'ㅡ', 'ㅣ', 'ㅐ', 'ㅒ', 'ㅔ', 'ㅖ', 'ㅘ', 'ㅙ', 'ㅚ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅢ']
  },
  { id: 'hangul1', title: 'Hangul 1', desc: 'Heca bloklarının qurulması: Samit + Sait yanaşması ilə ilk hecaların oxunuşu.', cards: ['가', '나', '다', '라', '마', '바', '사', '아', '자', '차', '카', '타', '파', '하'] },
  { id: 'hangul2', title: 'Hangul 2', desc: 'Son samitlər (Batchim) və söz sonu tələffüz qaydaları.', cards: ['각', '간', '갈', '감', '갑', '강', '갓', '갔'] }
];

const defaultWords = [
  { id: 1, word: '안녕', meaning: 'Salam (Annyeong)', topic: 'Mövzu 1', status: 'repeat' },
  { id: 2, word: '사랑', meaning: 'Sevgi (Sarang)', topic: 'Mövzu 1', status: 'repeat' },
  { id: 3, word: '학교', meaning: 'Məktəb (Hakgyo)', topic: 'Mövzu 1', status: 'known' },
  { id: 4, word: '친구', meaning: 'Dost (Chingu)', topic: 'Mövzu 1', status: 'repeat' },
  { id: 5, word: '감사합니다', meaning: 'Təşəkkür edirəm', topic: 'Mövzu 2', status: 'repeat' },
  { id: 6, word: '물', meaning: 'Su (Mul)', topic: 'Mövzu 2', status: 'known' },
  { id: 7, word: '한국', meaning: 'Koreya (Hanguk)', topic: 'Mövzu 2', status: 'repeat' },
  { id: 8, word: 'hslslgblk', meaning: 'Test sözü', topic: 'Mövzu 1', status: 'repeat' }
];

const defaultStories = [
  {
    id: 1,
    title: 'Koreyada Bir Gün',
    content: '안녕! 오늘은 학교에 가요. 친구와 함께 물을 마셔요. 한국은 정말 아름다워요. 감사합니다!'
  },
  {
    id: 2,
    title: 'Seulda Səhər',
    content: '안녕! 사랑과 친구는 소중해요. 학교에서 한국어를 배워요.'
  }
];

const storyGlossary = {
  '안녕': 'Salam',
  '오늘은': 'Bu gün (오늘 + 은)',
  '학교에': 'Məktəbə (학교 + 에)',
  '가요': 'Gedirəm',
  '친구와': 'Dostla (친구 + 와)',
  '함께': 'Birlikdə',
  '물을': 'Su (물 + 을)',
  '마셔요': 'İçirəm',
  '한국은': 'Koreya (한국 + 은)',
  '정말': 'Həqiqətən',
  '아름다워요': 'Gözəldir',
  '감사합니다': 'Təşəkkür edirəm',
  '사랑과': 'Sevgi və',
  '친구는': 'Dost (친구 + 는)',
  '소중해요': 'Dəyərlidir',
  '학교에서': 'Məktəbdə',
  '한국어를': 'Koreya dilini',
  '배워요': 'Öyrənirəm'
};

const defaultUsers = [
  { id: 'u1', name: 'Aysel 🌸', email: 'aysel@dilcate.az', xp: 240, streak: 5, avatar: '🌸', lastLogin: 'Bugün 10:15' },
  { id: 'u2', name: 'Murad 🐻', email: 'murad@dilcate.az', xp: 185, streak: 3, avatar: '🐻', lastLogin: 'Bugün 09:40' },
  { id: 'u3', name: 'Leyla 🐱', email: 'leyla@dilcate.az', xp: 120, streak: 2, avatar: '🐱', lastLogin: 'Dünən 21:30' }
];

const defaultMessages = [
  { id: 1, from: 'u1', to: 'me', text: 'Salam! Hangul dərslərini bitirmisən? 🌸' },
  { id: 2, from: 'u2', to: 'me', text: 'Yarışmada səni keçəcəm, hazır ol! 😄' }
];