const siteThemeConfig = {
  title: "dilcate",
  font: "Inspiration",
  logoDayFile: "logo-day.png",
  logoNightFile: "logo-night.png",
  icons: {
    xp: "🔥", community: "🏆", streak: "🔥", xpStat: "⭐",
    learned: "📚", tasks: "📝", lock: "🔒", crown: "👑",
    friends: "👥", chat: "💬", sound: "🔊", avatar: "🐰"
  }
};

const defaultLessons = [
  {
    id: 'elifba', title: 'Əlifba', icon: '🔤', image: '',
    desc: `Koreya əlifbası (Hangul) 1443-cü ildə Kral Böyük Seconq tərəfindən yaradılıb. Əlifba 40 hərfdən ibarətdir: 24 əsas (14 samit, 10 sait) və 16 mürəkkəb hərf.`,
    cards: ['ㅎ|h (hieut)', 'ㅏ|a', 'ㄴ|n (nieun)', 'ㄱ|g/k (giyeok)', 'ㄷ|d/t (digeut)', 'ㄹ|r/l (rieul)', 'ㅁ|m (mieum)', 'ㅂ|b/p (bieup)', 'ㅅ|s (siot)', 'ㅇ|ng/boş (ieung)', 'ㅈ|j (jieut)', 'ㅊ|ch (chieut)']
  },
  {
    id: 'samitler', title: 'Samitlər', icon: '🧱', image: '',
    desc: '14 əsas və 5 qoşa samit: ㄱ, ㄴ, ㄷ, ㄹ, ㅁ, ㅂ, ㅅ, ㅇ, ㅈ, ㅊ, ㅋ, ㅌ, ㅍ, ㅎ.',
    cards: ['ㄱ|g/k', 'ㄴ|n', 'ㄷ|d/t', 'ㄹ|r/l', 'ㅁ|m', 'ㅂ|b/p', 'ㅅ|s', 'ㅇ|ng', 'ㅈ|j', 'ㅊ|ch', 'ㅋ|k', 'ㅌ|t', 'ㅍ|p', 'ㅎ|h', 'ㄲ|kk', 'ㄸ|tt', 'ㅃ|pp', 'ㅆ|ss', 'ㅉ|jj']
  },
  {
    id: 'saitler', title: 'Saitlər', icon: '🎵', image: '',
    desc: '21 sait: 10 sadə, 11 mürəkkəb (diftong).',
    cards: ['ㅏ|a', 'ㅑ|ya', 'ㅓ|eo', 'ㅕ|yeo', 'ㅗ|o', 'ㅛ|yo', 'ㅜ|u', 'ㅠ|yu', 'ㅡ|ı', 'ㅣ|i', 'ㅐ|ae', 'ㅔ|e']
  },
  { id: 'hangul1', title: 'Hangul 1', icon: '🧩', image: '', desc: 'Heca bloklarının qurulması.', cards: ['가|ga', '나|na', '다|da', '라|ra', '마|ma', '바|ba', '사|sa', '아|a', '자|ja', '차|cha', '카|ka', '타|ta', '파|pa', '하|ha'] },
  { id: 'hangul2', title: 'Hangul 2', icon: '📦', image: '', desc: 'Son samitlər (Batchim).', cards: ['각|gak', '간|gan', '갈|gal', '감|gam', '갑|gap', '강|gang', '갓|gat', '갔|gass'] }
];

const defaultWords = [
  { id: 1, word: '안녕', meaning: 'Salam (Annyeong)', topic: 'Mövzu 1', status: 'repeat' },
  { id: 2, word: '사랑', meaning: 'Sevgi (Sarang)', topic: 'Mövzu 1', status: 'repeat' },
  { id: 3, word: '학교', meaning: 'Məktəb (Hakgyo)', topic: 'Mövzu 1', status: 'known' },
  { id: 4, word: '친구', meaning: 'Dost (Chingu)', topic: 'Mövzu 1', status: 'repeat' },
  { id: 5, word: '감사합니다', meaning: 'Təşəkkür edirəm', topic: 'Mövzu 2', status: 'repeat' },
  { id: 6, word: '물', meaning: 'Su (Mul)', topic: 'Mövzu 2', status: 'known' },
  { id: 7, word: '한국', meaning: 'Koreya (Hanguk)', topic: 'Mövzu 2', status: 'repeat' },
  { id: 8, word: '고양이', meaning: 'Pişik (Goyangi) 🐱', topic: 'Mövzu 2', status: 'repeat' }
];

const defaultStories = [
  { id: 1, title: 'Koreyada Bir Gün', content: '안녕! 오늘은 학교에 가요. 친구와 함께 물을 마셔요. 한국은 정말 아름다워요. 감사합니다!' },
  { id: 2, title: 'Seulda Səhər', content: '안녕! 사랑과 친구는 소중해요. 학교에서 한국어를 배워요.' }
];

const storyGlossary = {
  '안녕': 'Salam', '오늘은': 'Bu gün', '학교에': 'Məktəbə', '가요': 'Gedirəm',
  '친구와': 'Dostla', '함께': 'Birlikdə', '물을': 'Su', '마셔요': 'İçirəm',
  '한국은': 'Koreya', '정말': 'Həqiqətən', '아름다워요': 'Gözəldir', '감사합니다': 'Təşəkkür edirəm',
  '사랑과': 'Sevgi və', '친구는': 'Dost', '소중해요': 'Dəyərlidir', '학교에서': 'Məktəbdə',
  '한국어를': 'Koreya dilini', '배워요': 'Öyrənirəm'
};

const defaultUsers = [
  { id: 'u1', name: 'Aysel 🌸', email: 'aysel@dilcate.az', xp: 240, streak: 5, avatar: '🌸', lastLogin: 'Demo' },
  { id: 'u2', name: 'Murad 🐻', email: 'murad@dilcate.az', xp: 185, streak: 3, avatar: '🐻', lastLogin: 'Demo' }
];