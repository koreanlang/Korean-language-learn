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
    id: 'elifba', title: 'Əlifba', koTitle: '한글', icon: '🔤', image: '',
    desc: `Koreya əlifbası (한글 / Hangul) 1443-cü ildə Kral Böyük Seconq tərəfindən yaradılıb. Əlifba 40 hərfdən ibarətdir: 24 əsas (14 samit, 10 sait) və 16 mürəkkəb hərf.`,
    cards: ['ㅎ|h (히읗)', 'ㅏ|a (아)', 'ㄴ|n (니은)', 'ㄱ|g/k (기역)', 'ㄷ|d/t (디귿)', 'ㄹ|r/l (리을)', 'ㅁ|m (미음)', 'ㅂ|b/p (비읍)', 'ㅅ|s (시옷)', 'ㅇ|ng/boş (이응)', 'ㅈ|j (지읒)', 'ㅊ|ch (치읓)']
  },
  {
    id: 'samitler', title: 'Samitlər', koTitle: '자음', icon: '🧱', image: '',
    desc: 'Koreya əlifbasında 14 əsas və 5 qoşa samit (자음): ㄱ, ㄴ, ㄷ, ㄹ, ㅁ, ㅂ, ㅅ, ㅇ, ㅈ, ㅊ, ㅋ, ㅌ, ㅍ, ㅎ.',
    cards: ['ㄱ|g/k (기역)', 'ㄴ|n (니은)', 'ㄷ|d/t (디귿)', 'ㄹ|r/l (리을)', 'ㅁ|m (미음)', 'ㅂ|b/p (비읍)', 'ㅅ|s (시옷)', 'ㅇ|ng (이응)', 'ㅈ|j (지읒)', 'ㅊ|ch (치읓)', 'ㅋ|k (키읔)', 'ㅌ|t (티읕)', 'ㅍ|p (피읖)', 'ㅎ|h (히읗)', 'ㄲ|kk (쌍기역)', 'ㄸ|tt (쌍디귿)', 'ㅃ|pp (쌍비읍)', 'ㅆ|ss (쌍시옷)', 'ㅉ|jj (쌍지읒)']
  },
  {
    id: 'saitler', title: 'Saitlər', koTitle: '모음', icon: '🎵', image: '',
    desc: 'Koreya əlifbasında (한글) 21 sait (모음): 10 sadə, 11 mürəkkəb (diftong).',
    cards: ['ㅏ|a (아)', 'ㅑ|ya (야)', 'ㅓ|eo (어)', 'ㅕ|yeo (여)', 'ㅗ|o (오)', 'ㅛ|yo (요)', 'ㅜ|u (우)', 'ㅠ|yu (유)', 'ㅡ|ı (으)', 'ㅣ|i (이)', 'ㅐ|ae (애)', 'ㅔ|e (에)']
  },
  { id: 'hangul1', title: 'Hangul 1', koTitle: '한글 1', icon: '🧩', image: '', desc: 'Heca bloklarının qurulması (음절 만들기).', cards: ['가|ga', '나|na', '다|da', '라|ra', '마|ma', '바|ba', '사|sa', '아|a', '자|ja', '차|cha', '카|ka', '타|ta', '파|pa', '하|ha'] },
  { id: 'hangul2', title: 'Hangul 2', koTitle: '한글 2', icon: '📦', image: '', desc: 'Son samitlər (받침 / Batchim).', cards: ['각|gak', '간|gan', '갈|gal', '감|gam', '갑|gap', '강|gang', '갓|gat', '갔|gass'] }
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