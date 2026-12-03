import { useState, useEffect, useRef, useMemo, useId } from 'react';
import { MalluLogo } from './MalluLogo';
import { PeerEngine } from './utils/peer-engine';
import { isSpam, RateLimiter } from './utils/spam-filter';
import { ringtone } from './utils/ringtone';
import { Send, Phone, PhoneCall, Link as LinkIcon, Copy, Mic, Check, CheckCheck, MicOff, PhoneOff, X, Reply, Trash2, Video, VideoOff, Users, Lock, Download, Shuffle, Crown, Upload, AlertTriangle, MapPin, Image as ImageIcon, Camera, Loader2, ChevronDown, SwitchCamera, Volume2, VolumeX, UserPlus, Clock, Inbox, HelpCircle, Mail } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import { motion } from 'framer-motion';
import { GifPickerModal } from './components/GifPickerModal';
import { TwingleChatAdCard } from './components/TwingleChatAdCard';
import { processImageAttachment, uploadOrCompressImage, uploadMediaBlob, blobToDataUrl } from './utils/image-uploader';
import './index.css';

// Mock UI sounds
const sentSound = new Audio('/sent.mp3');
const receivedSound = new Audio('/received.mp3');

const isDev = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
const localOrigin = typeof window !== 'undefined' && window.location.origin ? window.location.origin : 'http://localhost:3000';
const localWs = typeof window !== 'undefined' ? `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws` : 'ws://localhost:3000/ws';
const BACKEND_URL = isDev ? localOrigin : 'https://ntfy.sh/malluchat_global_room_v4';
const WS_URL = isDev ? localWs : 'wss://ntfy.sh/malluchat_global_room_v4/ws';
const POST_URL = isDev ? `${BACKEND_URL}/api/messages` : BACKEND_URL;

const GoogleAdMessage = () => {
  useEffect(() => {
    try {
      (window as any).adsbygoogle = (window as any).adsbygoogle || [];
      (window as any).adsbygoogle.push({});
    } catch (e) { }
  }, []);

  return (
    <div className="google-ad-container" style={{ margin: '5px 0' }}>
      <ins className="adsbygoogle"
        style={{ display: 'block', minWidth: '200px', minHeight: '90px' }}
        data-ad-client="ca-pub-8351044334296545"
        data-ad-slot="8351044334"
        data-ad-format="fluid"
        data-ad-layout-key="-gw-3+1f-3d+2z"></ins>
    </div>
  );
};




export const isPublicChatMessage = (m: any): boolean => {
  if (!m) return false;
  if (m.isPrivate || m.recipientId) return false;
  if (['public-invite', 'accept', 'decline', 'typing_start', 'typing_stop', 'read', 'delivered', 'match_searching', 'random_match_handshake'].includes(m.type)) {
    return false;
  }
  if (!['text', 'voice', 'gif', 'image', 'ad', 'twingle-ad'].includes(m.type)) {
    return false;
  }
  if (m.type === 'text' && (!m.text || !m.text.trim())) return false;
  if (m.type === 'image' && !m.imageUrl && !m.thumbUrl) return false;
  if (m.type === 'voice' && !m.voiceBlob) return false;
  if (m.type === 'gif' && !m.gifUrl) return false;

  return true;
};

const safeSaveMessages = (key: string, items: any[]) => {
  const persistable = items.filter((m) => m?.type !== 'twingle-ad');
  try {
    localStorage.setItem(key, JSON.stringify(persistable));
  } catch {
    try {
      localStorage.setItem(key, JSON.stringify(persistable.slice(-40)));
    } catch {
      // Ignore storage failures in restricted or full storage environments
    }
  }
};

const clearOldMessages = () => {
  const now = Date.now();
  const limit = 86400000; // 24 hours in milliseconds

  // 1. Clean public messages
  const publicStored = localStorage.getItem('malluchat_public_messages');
  if (publicStored) {
    try {
      const parsed = JSON.parse(publicStored);
      const filtered = parsed.filter((m: any) => isPublicChatMessage(m) && now - m.timestamp < limit);
      safeSaveMessages('malluchat_public_messages', filtered);
    } catch (e) {
      localStorage.removeItem('malluchat_public_messages');
    }
  }

  // 2. Clean private messages
  const keysToProcess: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith('malluchat_private_messages_')) {
      keysToProcess.push(key);
    }
  }

  keysToProcess.forEach(key => {
    const stored = localStorage.getItem(key);
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        const filtered = parsed.filter((m: any) => now - m.timestamp < limit);
        if (filtered.length === 0) {
          localStorage.removeItem(key);
        } else {
          safeSaveMessages(key, filtered);
        }
      } catch (e) {
        localStorage.removeItem(key);
      }
    }
  });
};

const KOCHI_SUB_LOCS = ['Kakkanad', 'Edappally', 'Kaloor', 'Fort Kochi', 'Kalamassery', 'Palarivattom', 'Vytilla', 'Aluva', 'Cheranallur', 'Tripunithura', 'Panampilly Nagar', 'Kadavanthra', 'Vennala', 'Elamakkara', 'Maradu', 'Thevara'];
const CALICUT_SUB_LOCS = ['Elathur', 'Beypore', 'Nallalam', 'Chevayur', 'Kovoor', 'Pantheerankavu', 'Thondayad', 'Mankave', 'Kallayi', 'Vellimadukunnu', 'Nadakkavu', 'Pottammal', 'Karaparamba', 'Kottooli', 'Chevarambalam'];
const TRIVANDRUM_SUB_LOCS = ['Kazhakoottam', 'Kowdiar', 'Pattom', 'Vellayambalam', 'Varkala', 'Nemom', 'Peroorkada', 'Vizhinjam', 'Sreekaryam', 'Vattiyoorkavu', 'Ambalamukku', 'Sasthamangalam', 'Thirumala', 'Mannanthala', 'Nalanchira', 'Poojappura'];
const THRISSUR_SUB_LOCS = ['Kanattukara', 'Punkunnam', 'Ramavarmapuram', 'Ollur', 'Kuriachira', 'Ayyanthole', 'Kolazhy', 'Mannuthy', 'Koorkanchery', 'Guruvayur', 'Patturaikkal', 'Nadathara', 'Peringavu', 'Cheroor', 'Vilvattom'];
const MALAPPURAM_SUB_LOCS = ['Kottakkal', 'Manjeri', 'Perinthalmanna', 'Tirur', 'Ponnani', 'Nilambur', 'Kondotty', 'Valanchery', 'Edappal', 'Tanur', 'Wandoor', 'Melattur', 'Anakkayam', 'Mongam', 'Down Hill'];

const KOLLAM_SUB_LOCS = ['Chathannoor', 'Kottarakkara', 'Karunagappally', 'Chinnakada', 'Kadavoor', 'Kureepuzha', 'Polayathode', 'Eravipuram', 'Kollam Beach', 'Punalur', 'Pathanapuram', 'Kundara'];
const ALAPPUZHA_SUB_LOCS = ['Cherthala', 'Kayamkulam', 'Haripad', 'Ambalappuzha', 'Mavelikkara', 'Mannar', 'Punnamada', 'Kalavoor', 'Mararikulam', 'Kuttanad', 'Aroor'];
const KOTTAYAM_SUB_LOCS = ['Changanassery', 'Pala', 'Kanjirappally', 'Ettumanoor', 'Vaikom', 'Kumarakom', 'Pampady', 'Ponkunnam', 'Manarcad', 'Chingavanam'];
const PALAKKAD_SUB_LOCS = ['Ottapalam', 'Shoranur', 'Mannarkkad', 'Pattambi', 'Cherpulassery', 'Kallekkad', 'Olappamanna', 'Malampuzha', 'Chittur', 'Alathur'];
const KANNUR_SUB_LOCS = ['Thalassery', 'Payyanur', 'Taliparamba', 'Iritty', 'Mattannur', 'Payyambalam', 'Thottada', 'Chala', 'Valapattanam', 'Edakkad'];
const KASARAGOD_SUB_LOCS = ['Kanhangad', 'Nileshwar', 'Kumbla', 'Uppala', 'Manjeshwar', 'Cheruvathur', 'Bekal', 'Trikaripur'];
const PATHANAMTHITTA_SUB_LOCS = ['Adoor', 'Thiruvalla', 'Pandalam', 'Ranni', 'Konni', 'Mallappally', 'Kozhenchery', 'Pathanamthitta Town'];
const IDUKKI_SUB_LOCS = ['Thodupuzha', 'Munnar', 'Kattappana', 'Adimali', 'Nedumkandam', 'Kumily', 'Vagamon', 'Peermade'];
const WAYANAD_SUB_LOCS = ['Kalpetta', 'Sulthan Bathery', 'Mananthavady', 'Meppadi', 'Vythiri', 'Lakkidi', 'Ambalavayal'];

const GENERIC_SUB_LOCS = [
  'Aluva', 'Cherthala', 'Kayamkulam', 'Changanassery', 'Kottarakkara',
  'Punalur', 'Adoor', 'Thiruvalla', 'Thodupuzha', 'Pala',
  'Ettumanoor', 'Kattappana', 'Chalakudy', 'Irinjalakuda', 'Kodungallur',
  'Kunnamkulam', 'Shoranur', 'Ottapalam', 'Pattambi', 'Mannarkkad',
  'Kottakkal', 'Manjeri', 'Perinthalmanna', 'Tirur', 'Koduvally',
  'Thamarassery', 'Mukkam', 'Mavoor', 'Feroke', 'Thalassery',
  'Payyanur', 'Taliparamba', 'Kanhangad', 'Nileshwar', 'Kalpetta'
];

const KERALA_CITIES = [
  { name: 'Kochi, Kerala', lat: 9.9312, lon: 76.2673 },
  { name: 'Kozhikode, Kerala', lat: 11.2588, lon: 75.7804 },
  { name: 'Trivandrum, Kerala', lat: 8.5241, lon: 76.9366 },
  { name: 'Thrissur, Kerala', lat: 10.5276, lon: 76.2144 },
  { name: 'Malappuram, Kerala', lat: 11.0720, lon: 76.0740 },
  { name: 'Kollam, Kerala', lat: 8.8932, lon: 76.6141 },
  { name: 'Alappuzha, Kerala', lat: 9.4981, lon: 76.3388 },
  { name: 'Kottayam, Kerala', lat: 9.5916, lon: 76.5222 },
  { name: 'Palakkad, Kerala', lat: 10.7867, lon: 76.6548 },
  { name: 'Kannur, Kerala', lat: 11.8745, lon: 75.3704 },
  { name: 'Kasaragod, Kerala', lat: 12.5102, lon: 74.9852 },
  { name: 'Pathanamthitta, Kerala', lat: 9.2648, lon: 76.7870 },
  { name: 'Idukki, Kerala', lat: 9.8496, lon: 76.9904 },
  { name: 'Wayanad, Kerala', lat: 11.6050, lon: 76.0825 }
];

const getProfileLocationAndDistance = (profile: any, userCoords: { lat: number; lon: number } | null, index: number) => {
  const userLat = userCoords?.lat ?? 9.9312;
  const userLon = userCoords?.lon ?? 76.2673;

  // Sort KERALA_CITIES by distance from active user coordinates
  const sortedCities = [...KERALA_CITIES].sort((a, b) => {
    const distA = parseFloat(calculateDistance(userLat, userLon, a.lat, a.lon));
    const distB = parseFloat(calculateDistance(userLat, userLon, b.lat, b.lon));
    return distA - distB;
  });

  let chosenCity = sortedCities[0];
  const isNearest = profile.isLongDistance ? false : (index % 10 < 7); // 70% nearest city, 30% neighboring districts

  if (!isNearest && sortedCities.length > 1) {
    // Pick from neighboring to farther cities/districts (excluding closest one at index 0)
    const maxNeighbor = profile.isLongDistance ? sortedCities.length - 1 : Math.min(4, sortedCities.length - 1);
    const neighborIndex = 1 + (index % maxNeighbor);
    chosenCity = sortedCities[neighborIndex];
  }

  const cleanCity = chosenCity.name.split(',')[0].trim();
  const lowerCity = cleanCity.toLowerCase();

  let subLocList = GENERIC_SUB_LOCS;
  if (lowerCity.includes('kochi') || lowerCity.includes('cochin') || lowerCity.includes('ernakulam')) {
    subLocList = KOCHI_SUB_LOCS;
  } else if (lowerCity.includes('kozhikode') || lowerCity.includes('calicut')) {
    subLocList = CALICUT_SUB_LOCS;
  } else if (lowerCity.includes('trivandrum') || lowerCity.includes('thiruvananthapuram')) {
    subLocList = TRIVANDRUM_SUB_LOCS;
  } else if (lowerCity.includes('thrissur') || lowerCity.includes('trichur')) {
    subLocList = THRISSUR_SUB_LOCS;
  } else if (lowerCity.includes('malappuram')) {
    subLocList = MALAPPURAM_SUB_LOCS;
  } else if (lowerCity.includes('kollam') || lowerCity.includes('quilon')) {
    subLocList = KOLLAM_SUB_LOCS;
  } else if (lowerCity.includes('alappuzha') || lowerCity.includes('alleppey')) {
    subLocList = ALAPPUZHA_SUB_LOCS;
  } else if (lowerCity.includes('kottayam')) {
    subLocList = KOTTAYAM_SUB_LOCS;
  } else if (lowerCity.includes('palakkad') || lowerCity.includes('palghat')) {
    subLocList = PALAKKAD_SUB_LOCS;
  } else if (lowerCity.includes('kannur') || lowerCity.includes('cannanore')) {
    subLocList = KANNUR_SUB_LOCS;
  } else if (lowerCity.includes('kasaragod') || lowerCity.includes('cassergode')) {
    subLocList = KASARAGOD_SUB_LOCS;
  } else if (lowerCity.includes('pathanamthitta')) {
    subLocList = PATHANAMTHITTA_SUB_LOCS;
  } else if (lowerCity.includes('idukki')) {
    subLocList = IDUKKI_SUB_LOCS;
  } else if (lowerCity.includes('wayanad')) {
    subLocList = WAYANAD_SUB_LOCS;
  }

  const subLoc = subLocList[index % subLocList.length];
  const locationText = `${subLoc}, ${cleanCity}`;

  // Calculate distance:
  let distance = 0;
  if (isNearest) {
    // Proximity offset based distance (typically 1.5 - 20 km)
    const distVal = parseFloat(calculateDistance(userLat, userLon, userLat + (profile.latOffset ?? 0), userLon + (profile.lonOffset ?? 0)));
    distance = isNaN(distVal) ? (profile.defaultDist ?? 2.5) : distVal;
  } else {
    // Proximity to the neighboring city center plus offset
    const cityDist = parseFloat(calculateDistance(userLat, userLon, chosenCity.lat, chosenCity.lon));
    const offsetDist = Math.abs((profile.latOffset ?? 0) * 110) + Math.abs((profile.lonOffset ?? 0) * 110);
    const distVal = parseFloat((cityDist + offsetDist).toFixed(1));
    const computed = isNaN(distVal) ? (profile.defaultDist ?? 45.0) : distVal;
    distance = profile.isLongDistance ? Math.max(computed, profile.defaultDist ?? 35.0) : computed;
  }

  return { locationText, distance };
};

const getUserSubLocation = (username: string, cityName: string) => {
  const cleanCity = cityName.split(',')[0].trim();
  const lowerCity = cleanCity.toLowerCase();

  let subLocList = GENERIC_SUB_LOCS;
  if (lowerCity.includes('kochi') || lowerCity.includes('cochin') || lowerCity.includes('ernakulam')) {
    subLocList = KOCHI_SUB_LOCS;
  } else if (lowerCity.includes('kozhikode') || lowerCity.includes('calicut')) {
    subLocList = CALICUT_SUB_LOCS;
  } else if (lowerCity.includes('trivandrum') || lowerCity.includes('thiruvananthapuram')) {
    subLocList = TRIVANDRUM_SUB_LOCS;
  } else if (lowerCity.includes('thrissur') || lowerCity.includes('trichur')) {
    subLocList = THRISSUR_SUB_LOCS;
  } else if (lowerCity.includes('malappuram')) {
    subLocList = MALAPPURAM_SUB_LOCS;
  } else if (lowerCity.includes('kollam') || lowerCity.includes('quilon')) {
    subLocList = KOLLAM_SUB_LOCS;
  } else if (lowerCity.includes('alappuzha') || lowerCity.includes('alleppey')) {
    subLocList = ALAPPUZHA_SUB_LOCS;
  } else if (lowerCity.includes('kottayam')) {
    subLocList = KOTTAYAM_SUB_LOCS;
  } else if (lowerCity.includes('palakkad') || lowerCity.includes('palghat')) {
    subLocList = PALAKKAD_SUB_LOCS;
  } else if (lowerCity.includes('kannur') || lowerCity.includes('cannanore')) {
    subLocList = KANNUR_SUB_LOCS;
  } else if (lowerCity.includes('kasaragod') || lowerCity.includes('cassergode')) {
    subLocList = KASARAGOD_SUB_LOCS;
  } else if (lowerCity.includes('pathanamthitta')) {
    subLocList = PATHANAMTHITTA_SUB_LOCS;
  } else if (lowerCity.includes('idukki')) {
    subLocList = IDUKKI_SUB_LOCS;
  } else if (lowerCity.includes('wayanad')) {
    subLocList = WAYANAD_SUB_LOCS;
  }

  let hash = 0;
  for (let i = 0; i < username.length; i++) {
    hash = username.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash);
  const subLoc = subLocList[index % subLocList.length];
  return `${subLoc}, ${cleanCity}`;
};

const DEMO_PROFILES = [
  { id: 'demo-1', name: 'Aisha', gender: 'female', status: 'online', latOffset: 0.012, lonOffset: -0.008, defaultDist: 1.5, avatar: 'Ai', hasVideo: true },
  { id: 'demo-2', name: 'Ananya', gender: 'female', status: 'online', latOffset: -0.005, lonOffset: 0.015, defaultDist: 1.8, avatar: 'An' },
  { id: 'demo-3', name: 'Fathima', gender: 'female', status: 'online', latOffset: 0.022, lonOffset: 0.018, defaultDist: 3.2, avatar: 'Fa', hasVideo: true },
  { id: 'demo-4', name: 'Devika', gender: 'female', status: 'offline', latOffset: -0.018, lonOffset: -0.025, defaultDist: 3.8, avatar: 'De' },
  { id: 'demo-5', name: 'Riza', gender: 'female', status: 'online', latOffset: 0.052, lonOffset: -0.012, defaultDist: 5.7, avatar: 'Ri', hasVideo: true },
  { id: 'demo-6', name: 'Gopika', gender: 'female', status: 'online', latOffset: 0.008, lonOffset: 0.042, defaultDist: 4.8, avatar: 'Go' },
  { id: 'demo-7', name: 'Jasna', gender: 'female', status: 'offline', latOffset: -0.045, lonOffset: -0.012, defaultDist: 5.1, avatar: 'Ja' },
  { id: 'demo-8', name: 'Malavika', gender: 'female', status: 'online', latOffset: 0.052, lonOffset: 0.028, defaultDist: 6.5, avatar: 'Ma', hasVideo: true },
  { id: 'demo-9', name: 'Naadiya', gender: 'female', status: 'online', latOffset: -0.022, lonOffset: 0.058, defaultDist: 6.8, avatar: 'Na' },
  { id: 'demo-10', name: 'Kavya', gender: 'female', status: 'offline', latOffset: 0.062, lonOffset: -0.048, defaultDist: 8.7, avatar: 'Ka' },
  { id: 'demo-11', name: 'Sneha', gender: 'female', status: 'online', latOffset: -0.032, lonOffset: 0.022, defaultDist: 4.1, avatar: 'Sn', hasVideo: true },
  { id: 'demo-12', name: 'Maria', gender: 'female', status: 'offline', latOffset: 0.045, lonOffset: -0.035, defaultDist: 6.2, avatar: 'Mr' },
  { id: 'demo-13', name: 'Riya', gender: 'female', status: 'online', latOffset: -0.012, lonOffset: 0.065, defaultDist: 7.1, avatar: 'Ry', hasVideo: true },
  { id: 'demo-14', name: 'Sherin', gender: 'female', status: 'offline', latOffset: 0.075, lonOffset: 0.012, defaultDist: 9.3, avatar: 'Sh' },
  { id: 'demo-15', name: 'Sandra', gender: 'female', status: 'online', latOffset: -0.055, lonOffset: 0.045, defaultDist: 8.0, avatar: 'Sa' },
  { id: 'demo-16', name: 'Farhana', gender: 'female', status: 'offline', latOffset: 0.015, lonOffset: -0.062, defaultDist: 6.9, avatar: 'Fa', hasVideo: true },
  { id: 'demo-17', name: 'Shilpa', gender: 'female', status: 'online', latOffset: -0.025, lonOffset: -0.055, defaultDist: 7.4, avatar: 'Sp' },
  { id: 'demo-18', name: 'Anjali', gender: 'female', status: 'offline', latOffset: 0.038, lonOffset: 0.052, defaultDist: 5.5, avatar: 'Aj' },
  { id: 'demo-19', name: 'Akhil', gender: 'male', status: 'online', latOffset: -0.015, lonOffset: -0.008, defaultDist: 1.8, avatar: 'Ak', hasVideo: true },
  { id: 'demo-20', name: 'Faisal', gender: 'male', status: 'online', latOffset: 0.028, lonOffset: 0.002, defaultDist: 3.1, avatar: 'Fi' },
  { id: 'demo-21', name: 'Rahul', gender: 'male', status: 'offline', latOffset: -0.042, lonOffset: 0.025, defaultDist: 5.3, avatar: 'Ra' },
  { id: 'demo-22', name: 'Shamil', gender: 'male', status: 'online', latOffset: 0.062, lonOffset: -0.022, defaultDist: 7.6, avatar: 'Sm', hasVideo: true },
  { id: 'demo-23', name: 'Vishnu', gender: 'male', status: 'offline', latOffset: -0.038, lonOffset: -0.048, defaultDist: 6.4, avatar: 'Vi' },
  { id: 'demo-24', name: 'Anas', gender: 'male', status: 'online', latOffset: 0.018, lonOffset: 0.055, defaultDist: 5.0, avatar: 'An' },
  { id: 'demo-25', name: 'Meera', gender: 'female', status: 'online', latOffset: 0.182, lonOffset: -0.052, defaultDist: 21.0, avatar: 'Me', hasVideo: true },
  { id: 'demo-26', name: 'Nafiah', gender: 'female', status: 'online', latOffset: -0.155, lonOffset: 0.122, defaultDist: 21.8, avatar: 'Na' },
  { id: 'demo-27', name: 'Sruthi', gender: 'female', status: 'offline', latOffset: 0.168, lonOffset: -0.095, defaultDist: 21.4, avatar: 'Sr' },
  { id: 'demo-28', name: 'Hadiya', gender: 'female', status: 'online', latOffset: -0.215, lonOffset: 0.142, defaultDist: 28.5, avatar: 'Ha', hasVideo: true },
  { id: 'demo-29', name: 'Aswathy', gender: 'female', status: 'online', latOffset: 0.278, lonOffset: -0.082, defaultDist: 32.0, avatar: 'As' },
  { id: 'demo-30', name: 'Shabna', gender: 'female', status: 'offline', latOffset: -0.175, lonOffset: -0.065, defaultDist: 20.8, avatar: 'Sh' },
  { id: 'demo-31', name: 'Karthika', gender: 'female', status: 'online', latOffset: 0.192, lonOffset: 0.045, defaultDist: 21.8, avatar: 'Ka', hasVideo: true },
  { id: 'demo-32', name: 'Fida', gender: 'female', status: 'online', latOffset: -0.252, lonOffset: -0.115, defaultDist: 30.7, avatar: 'Fi' },
  { id: 'demo-33', name: 'Parvathy', gender: 'female', status: 'offline', latOffset: 0.312, lonOffset: 0.055, defaultDist: 35.1, avatar: 'Pa' },
  { id: 'demo-34', name: 'Dilsha', gender: 'female', status: 'online', latOffset: -0.162, lonOffset: 0.085, defaultDist: 20.3, avatar: 'Di', hasVideo: true },
  { id: 'demo-35', name: 'Jithin', gender: 'male', status: 'online', latOffset: 0.185, lonOffset: -0.045, defaultDist: 21.1, avatar: 'Ji' },
  { id: 'demo-36', name: 'Nabeel', gender: 'male', status: 'online', latOffset: -0.178, lonOffset: 0.082, defaultDist: 21.7, avatar: 'Na' },
  { id: 'demo-37', name: 'Pranav', gender: 'male', status: 'offline', latOffset: 0.222, lonOffset: 0.115, defaultDist: 27.8, avatar: 'Pr' },
  { id: 'demo-38', name: 'Ashique', gender: 'male', status: 'online', latOffset: -0.192, lonOffset: -0.035, defaultDist: 21.6, avatar: 'As', hasVideo: true },
  { id: 'demo-39', name: 'Siddharth', gender: 'male', status: 'offline', latOffset: 0.265, lonOffset: -0.092, defaultDist: 31.2, avatar: 'Si' },
  { id: 'demo-40', name: 'Arshad', gender: 'male', status: 'online', latOffset: -0.181, lonOffset: 0.048, defaultDist: 20.8, avatar: 'Ar' },
  // Additional Muslim & Hindu girls demo profiles for Call Section
  { id: 'demo-41', name: 'Shahana', gender: 'female', status: 'online', latOffset: 0.009, lonOffset: -0.014, defaultDist: 1.4, avatar: 'Sh', hasVideo: true },
  { id: 'demo-42', name: 'Haritha', gender: 'female', status: 'online', latOffset: -0.34, lonOffset: 0.28, defaultDist: 34.5, isLongDistance: true, avatar: 'Ha' },
  { id: 'demo-43', name: 'Ameena', gender: 'female', status: 'online', latOffset: 0.019, lonOffset: 0.007, defaultDist: 2.1, avatar: 'Am', hasVideo: true },
  { id: 'demo-44', name: 'Athira', gender: 'female', status: 'online', latOffset: 0.38, lonOffset: -0.32, defaultDist: 38.2, isLongDistance: true, avatar: 'At' },
  { id: 'demo-45', name: 'Thasni', gender: 'female', status: 'online', latOffset: 0.025, lonOffset: -0.015, defaultDist: 2.9, avatar: 'Th' },
  { id: 'demo-46', name: 'Arya', gender: 'female', status: 'online', latOffset: -0.42, lonOffset: 0.35, defaultDist: 42.0, isLongDistance: true, avatar: 'Ar', hasVideo: true },
  { id: 'demo-47', name: 'Sumayya', gender: 'female', status: 'offline', latOffset: 0.46, lonOffset: 0.39, defaultDist: 45.8, isLongDistance: true, avatar: 'Su' },
  { id: 'demo-48', name: 'Revathy', gender: 'female', status: 'online', latOffset: -0.49, lonOffset: -0.42, defaultDist: 49.3, isLongDistance: true, avatar: 'Re' },
  { id: 'demo-49', name: 'Rameeza', gender: 'female', status: 'online', latOffset: 0.52, lonOffset: -0.45, defaultDist: 52.6, isLongDistance: true, avatar: 'Ra', hasVideo: true },
  { id: 'demo-50', name: 'Nandana', gender: 'female', status: 'online', latOffset: -0.55, lonOffset: 0.48, defaultDist: 55.4, isLongDistance: true, avatar: 'Na' },
  { id: 'demo-51', name: 'Safa', gender: 'female', status: 'online', latOffset: 0.58, lonOffset: 0.51, defaultDist: 58.7, isLongDistance: true, avatar: 'Sa', hasVideo: true },
  { id: 'demo-52', name: 'Pooja', gender: 'female', status: 'online', latOffset: -0.61, lonOffset: -0.54, defaultDist: 61.2, isLongDistance: true, avatar: 'Po' },
  { id: 'demo-53', name: 'Mubashira', gender: 'female', status: 'offline', latOffset: 0.64, lonOffset: -0.57, defaultDist: 64.5, isLongDistance: true, avatar: 'Mu' },
  { id: 'demo-54', name: 'Keerthana', gender: 'female', status: 'online', latOffset: -0.67, lonOffset: 0.60, defaultDist: 67.8, isLongDistance: true, avatar: 'Ke', hasVideo: true },
  { id: 'demo-55', name: 'Fasna', gender: 'female', status: 'online', latOffset: 0.70, lonOffset: 0.63, defaultDist: 70.4, isLongDistance: true, avatar: 'Fa' },
  { id: 'demo-56', name: 'Reshma', gender: 'female', status: 'online', latOffset: -0.73, lonOffset: -0.66, defaultDist: 73.1, isLongDistance: true, avatar: 'Re', hasVideo: true },
  { id: 'demo-57', name: 'Hasna', gender: 'female', status: 'online', latOffset: 0.76, lonOffset: -0.69, defaultDist: 76.2, isLongDistance: true, avatar: 'Ha' },
  { id: 'demo-58', name: 'Gayathri', gender: 'female', status: 'online', latOffset: -0.79, lonOffset: 0.72, defaultDist: 79.5, isLongDistance: true, avatar: 'Ga', hasVideo: true },
  { id: 'demo-59', name: 'Rinsha', gender: 'female', status: 'online', latOffset: 0.82, lonOffset: 0.75, defaultDist: 82.0, isLongDistance: true, avatar: 'Ri' },
  { id: 'demo-60', name: 'Saranya', gender: 'female', status: 'offline', latOffset: -0.85, lonOffset: -0.78, defaultDist: 85.3, isLongDistance: true, avatar: 'Sa' },
  { id: 'demo-61', name: 'Lubna', gender: 'female', status: 'online', latOffset: 0.88, lonOffset: -0.81, defaultDist: 88.0, isLongDistance: true, avatar: 'Lu', hasVideo: true },
  { id: 'demo-62', name: 'Abhirami', gender: 'female', status: 'online', latOffset: -0.91, lonOffset: 0.84, defaultDist: 91.2, isLongDistance: true, avatar: 'Ab' },
  { id: 'demo-63', name: 'Shifana', gender: 'female', status: 'online', latOffset: 0.94, lonOffset: 0.87, defaultDist: 94.6, isLongDistance: true, avatar: 'Sh', hasVideo: true },
  { id: 'demo-64', name: 'Aparna', gender: 'female', status: 'online', latOffset: -0.97, lonOffset: -0.90, defaultDist: 97.4, isLongDistance: true, avatar: 'Ap' },
  { id: 'demo-65', name: 'Afnitha', gender: 'female', status: 'online', latOffset: 1.00, lonOffset: -0.93, defaultDist: 100.8, isLongDistance: true, avatar: 'Af', hasVideo: true },
  { id: 'demo-66', name: 'Meenakshi', gender: 'female', status: 'online', latOffset: -1.03, lonOffset: 0.96, defaultDist: 103.5, isLongDistance: true, avatar: 'Me' },
  { id: 'demo-67', name: 'Nihala', gender: 'female', status: 'online', latOffset: 1.06, lonOffset: 0.99, defaultDist: 106.2, isLongDistance: true, avatar: 'Ni', hasVideo: true },
  { id: 'demo-68', name: 'Sreelekshmi', gender: 'female', status: 'offline', latOffset: -1.09, lonOffset: -1.02, defaultDist: 109.4, isLongDistance: true, avatar: 'Sr' },
  { id: 'demo-69', name: 'Najma', gender: 'female', status: 'online', latOffset: 1.12, lonOffset: -1.05, defaultDist: 112.0, isLongDistance: true, avatar: 'Na', hasVideo: true },
  { id: 'demo-70', name: 'Archana', gender: 'female', status: 'online', latOffset: -1.15, lonOffset: 1.08, defaultDist: 115.3, isLongDistance: true, avatar: 'Ar' },
  { id: 'demo-71', name: 'Ashida', gender: 'female', status: 'online', latOffset: 1.18, lonOffset: 1.11, defaultDist: 118.6, isLongDistance: true, avatar: 'As', hasVideo: true },
  { id: 'demo-72', name: 'Aswini', gender: 'female', status: 'online', latOffset: -1.21, lonOffset: -1.14, defaultDist: 121.2, isLongDistance: true, avatar: 'As' },
  { id: 'demo-73', name: 'Jaseela', gender: 'female', status: 'online', latOffset: 1.24, lonOffset: -1.17, defaultDist: 124.5, isLongDistance: true, avatar: 'Ja', hasVideo: true },
  { id: 'demo-74', name: 'Akhila', gender: 'female', status: 'online', latOffset: -0.122, lonOffset: 0.118, defaultDist: 19.6, avatar: 'Ak' },
  { id: 'demo-75', name: 'Shamna', gender: 'female', status: 'offline', latOffset: 1.28, lonOffset: 1.21, defaultDist: 128.0, isLongDistance: true, avatar: 'Sh' },
  { id: 'demo-76', name: 'Dhanya', gender: 'female', status: 'online', latOffset: -0.129, lonOffset: -0.128, defaultDist: 21.2, avatar: 'Dh', hasVideo: true },
  { id: 'demo-77', name: 'Rizwana', gender: 'female', status: 'online', latOffset: 0.139, lonOffset: -0.133, defaultDist: 22.0, avatar: 'Ri' },
  { id: 'demo-78', name: 'Nayana', gender: 'female', status: 'online', latOffset: -0.138, lonOffset: 0.137, defaultDist: 22.8, avatar: 'Na', hasVideo: true },
  { id: 'demo-79', name: 'Farzana', gender: 'female', status: 'online', latOffset: 0.147, lonOffset: 0.142, defaultDist: 23.6, avatar: 'Fa' },
  { id: 'demo-80', name: 'Surya', gender: 'female', status: 'online', latOffset: -0.146, lonOffset: -0.145, defaultDist: 24.3, avatar: 'Su', hasVideo: true },
  { id: 'demo-81', name: 'Bushra', gender: 'female', status: 'online', latOffset: 0.155, lonOffset: -0.151, defaultDist: 25.1, avatar: 'Bu', hasVideo: true },
  { id: 'demo-82', name: 'Divya', gender: 'female', status: 'offline', latOffset: -0.153, lonOffset: 0.155, defaultDist: 25.9, avatar: 'Di' }
];

const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const R = 6371; // km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return (R * c).toFixed(1);
};

export interface IncomingChatRequest {
  id: string;
  senderId: string;
  senderName: string;
  timestamp: number;
  conn?: any;
}

export const formatRequestTime = (timestamp: number) => {
  const seconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (seconds < 5) return 'Just now';
  if (seconds < 60) return `${seconds}s ago`;
  const mins = Math.floor(seconds / 60);
  return `${mins}m ago`;
};

export default function App() {
  const [viewMode, setViewMode] = useState<'private' | 'public' | 'random'>('public');
  const [username, setUsername] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('malluchat_username') || '';
    }
    return '';
  });

  const [loginName, setLoginName] = useState<string>('');
  const [loginError, setLoginError] = useState<string>('');
  const [showLoginModal, setShowLoginModal] = useState(false);

  // Premium paywall states
  const [isPremium] = useState<boolean>(() => localStorage.getItem('malluchat_premium') === 'true');
  const [paywallTriggerReason, setPaywallTriggerReason] = useState<'calling' | 'filter'>('calling');
  const [isVerifyingPayment, setIsVerifyingPayment] = useState<boolean>(false);
  const [remoteCameraStatus, setRemoteCameraStatus] = useState<boolean>(false);
  const randomMatchActiveRef = useRef<string | null>(null);

  // Random Calling states
  const [genderFilter, setGenderFilter] = useState<'female' | 'male' | 'all'>('all');
  const [userCoords, setUserCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [detectedCity, setDetectedCity] = useState<string>('Kochi, Kerala');
  const [, setLocationSource] = useState<'GPS' | 'Network' | 'Default'>('Default');
  const [activeCallingUser, setActiveCallingUser] = useState<any | null>(null);
  const [showPaywall, setShowPaywall] = useState<boolean>(false);
  const [selectedPlan, setSelectedPlan] = useState<{ amount: number; duration: string; label: string } | null>(null);
  const [paymentScreenshot, setPaymentScreenshot] = useState<string | null>(null);
  const [screenshotFileName, setScreenshotFileName] = useState<string>('');
  const [, setVerificationSubmitted] = useState<boolean>(false);
  const [verificationAttempts, setVerificationAttempts] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('malluchat_payment_verification_attempts');
      return saved ? parseInt(saved, 10) : 0;
    } catch (e) {
      return 0;
    }
  });
  const [verificationError, setVerificationError] = useState<string | null>(null);
  const [copiedSupportEmail, setCopiedSupportEmail] = useState<boolean>(false);
  const [copiedUpi, setCopiedUpi] = useState<boolean>(false);
  const [targetUpiId, setTargetUpiId] = useState<string>('BHARATPE2J0A0P6U4O28675@unitype');
  const [showPaymentSettings, setShowPaymentSettings] = useState<boolean>(false);
  const [showQrCode, setShowQrCode] = useState<boolean>(false);
  const [currentTxnId, setCurrentTxnId] = useState<string>('');
  const [ringingTimeout, setRingingTimeout] = useState<any | null>(null);
  const ringingTimeoutRef = useRef<any>(null);
  ringingTimeoutRef.current = ringingTimeout;
  const [demoUsers, setDemoUsers] = useState<any[]>(DEMO_PROFILES);

  const userLocationText = useMemo(() => {
    if (!username) return detectedCity.split(',')[0].trim();
    return getUserSubLocation(username, detectedCity);
  }, [username, detectedCity]);

  // Video Call States
  const [isCameraOff, setIsCameraOff] = useState<boolean>(true);
  const [callDuration, setCallDuration] = useState<number>(0);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [isSwappedVideo, setIsSwappedVideo] = useState<boolean>(false);
  const [isSpeakerMuted, setIsSpeakerMuted] = useState<boolean>(false);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);

  // Fake accurate-looking live users count starting at 400
  const [liveUsers, setLiveUsers] = useState<number>(400);

  // Private Chat States
  const [roomId, setRoomId] = useState<string>('');
  const [myId, setMyId] = useState<string>('');
  const [peerEngine] = useState(() => new PeerEngine());
  const [status, setStatus] = useState<string>('disconnected');
  const [messages, setMessages] = useState<any[]>([]);
  const [inputText, setInputText] = useState<string>('');

  // Public Chat States
  const [publicMessages, setPublicMessages] = useState<any[]>(() => {
    const stored = localStorage.getItem('malluchat_public_messages');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        const now = Date.now();
        return parsed.filter(
          (m: any) => m?.type !== 'twingle-ad' && isPublicChatMessage(m) && now - m.timestamp < 86400000
        );
      } catch (e) {
        return [];
      }
    }
    return [];
  });
  const [publicInput, setPublicInput] = useState<string>('');

  // GIF & Image states
  const [showGifPicker, setShowGifPicker] = useState<boolean>(false);
  const [enlargedGifUrl, setEnlargedGifUrl] = useState<string | null>(null);
  const [enlargedFallbackUrl, setEnlargedFallbackUrl] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState<boolean>(false);

  // Reply State
  const [replyingTo, setReplyingTo] = useState<any | null>(null);
  const replyingToRef = useRef<any | null>(null);
  replyingToRef.current = replyingTo;

  // Admin States
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [isAdminAuth, setIsAdminAuth] = useState(false);
  const [adImageUrl, setAdImageUrl] = useState('');
  const [adLinkUrl, setAdLinkUrl] = useState('');
  const [adText, setAdText] = useState('');
  const [adSponsor, setAdSponsor] = useState('Sponsor');
  const [adType, setAdType] = useState<'custom' | 'google'>('custom');

  // Timed in-chat Twingle sponsored ad refs (injected 16 seconds after entering the site)
  const hasTwingleAdFiredRef = useRef<boolean>(false);
  const hasInjectedTwinglePrivateRef = useRef<boolean>(false);

  // Incoming personal chat requests queue & management
  const [incomingRequests, setIncomingRequests] = useState<IncomingChatRequest[]>([]);
  const incomingRequestsRef = useRef(incomingRequests);
  incomingRequestsRef.current = incomingRequests;
  const [showRequestsModal, setShowRequestsModal] = useState<boolean>(false);
  const lastRequestSoundTimeRef = useRef<number>(0);

  const [incomingCallRequest, setIncomingCallRequest] = useState<{ fromId: string, fromName: string, isVideo: boolean } | null>(null);
  const incomingCallRequestRef = useRef(incomingCallRequest);
  incomingCallRequestRef.current = incomingCallRequest;
  const [remoteUsername, setRemoteUsername] = useState<string>('User');
  const [activePrivatePeerId, setActivePrivatePeerId] = useState<string>('');
  const activePrivatePeerIdRef = useRef(activePrivatePeerId);
  activePrivatePeerIdRef.current = activePrivatePeerId;

  // Advanced features
  const [remoteTyping, setRemoteTyping] = useState<boolean>(false);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [isSendingVoice, setIsSendingVoice] = useState<boolean>(false);
  const [recordingTime, setRecordingTime] = useState<number>(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordingStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<BlobPart[]>([]);
  const isStartingRecordingRef = useRef<boolean>(false);
  const recordingStartTimeRef = useRef<number>(0);
  const typingTimeoutRef = useRef<any>(null);
  const viewModeRef = useRef(viewMode);
  viewModeRef.current = viewMode;
  const usernameRef = useRef(username);
  usernameRef.current = username;

  const myIdRef = useRef(myId);
  myIdRef.current = myId;
  const statusRef = useRef(status);
  statusRef.current = status;
  const isCancelingVoiceRef = useRef<boolean>(false);
  const handleEndCallRef = useRef<(stopTracks?: boolean) => void>(() => {});
  const handleCancelCallRef = useRef<() => void>(() => {});
  const p2pReconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const p2pReconnectAttemptsRef = useRef<number>(0);
  const lastTypingSentAtRef = useRef<number>(0);

  const clearP2PReconnect = () => {
    if (p2pReconnectTimerRef.current) {
      clearTimeout(p2pReconnectTimerRef.current);
      p2pReconnectTimerRef.current = null;
    }
    p2pReconnectAttemptsRef.current = 0;
  };

  const loadPrivateHistory = (peerId: string) => {
    if (!peerId) return;
    const stored = localStorage.getItem(`malluchat_private_messages_${peerId}`);
    if (!stored) return;
    try {
      const parsed = JSON.parse(stored);
      const now = Date.now();
      const filtered = parsed.filter((m: any) => now - m.timestamp < 86400000);
      setMessages(prev => {
        const map = new Map();
        filtered.forEach((m: any) => map.set(m.id, m));
        prev.forEach((m: any) => map.set(m.id, m));
        return Array.from(map.values()).sort((a: any, b: any) => a.timestamp - b.timestamp);
      });
      safeSaveMessages(`malluchat_private_messages_${peerId}`, filtered);
    } catch {
      // Keep in-memory messages if storage fails to parse
    }
  };

  const sendPrivateMessage = (msgPayload: any) => {
    const targetPeerId = msgPayload.recipientId || activePrivatePeerIdRef.current || peerEngine.connection?.peer;
    if (!targetPeerId) return false;

    const senderId = myIdRef.current || peerEngine.id;
    const fullMsg = {
      ...msgPayload,
      senderId,
      senderName: usernameRef.current || 'User',
      isPrivate: true,
      recipientId: targetPeerId,
      timestamp: msgPayload.timestamp || Date.now()
    };

    const p2pSent = peerEngine.sendMessage(fullMsg, targetPeerId);
    if (!p2pSent) {
      fetch(POST_URL, {
        method: 'POST',
        body: JSON.stringify(fullMsg)
      }).catch(err => console.error("Private message relay failed:", err));
    }
    return true;
  };

  const addIncomingChatRequest = (req: { senderId: string, senderName: string, conn?: any }) => {
    const localPeerId = myIdRef.current || peerEngine.id;
    if (!req.senderId || req.senderId === localPeerId) return;

    // If currently in an active private chat with someone else, automatically decline with busy
    if (statusRef.current === 'connected' && activePrivatePeerIdRef.current && activePrivatePeerIdRef.current !== req.senderId) {
      if (req.conn && req.conn !== peerEngine.connection) {
        try { req.conn.close(); } catch (_) {}
      }
      peerEngine.sendDeclineRequest(req.senderId, { type: 'decline', senderName: usernameRef.current, reason: 'busy' });
      return;
    }

    // Play subtle alert tone debounced
    const now = Date.now();
    if (now - lastRequestSoundTimeRef.current > 1500) {
      try { receivedSound.play().catch(() => {}); } catch (_) {}
      lastRequestSoundTimeRef.current = now;
    }

    setIncomingRequests(prev => {
      const existsIndex = prev.findIndex(r => r.senderId === req.senderId);
      if (existsIndex >= 0) {
        const updated = [...prev];
        updated[existsIndex] = {
          ...updated[existsIndex],
          senderName: req.senderName || updated[existsIndex].senderName,
          conn: req.conn || updated[existsIndex].conn,
          timestamp: now
        };
        return updated;
      }
      return [
        {
          id: req.senderId,
          senderId: req.senderId,
          senderName: req.senderName || 'User',
          conn: req.conn,
          timestamp: now
        },
        ...prev
      ];
    });
  };

  const declineIncomingRequest = (req: IncomingChatRequest) => {
    if (req.conn && req.conn !== peerEngine.connection) {
      try { req.conn.close(); } catch (_) {}
    }
    peerEngine.sendDeclineRequest(req.senderId, { type: 'decline', senderName: usernameRef.current });
    sendPrivateMessage({
      id: uuidv4(),
      type: 'decline',
      recipientId: req.senderId,
      senderName: usernameRef.current,
      senderId: myIdRef.current || peerEngine.id
    });
  };

  const handleAcceptRequest = (req: IncomingChatRequest) => {
    const senderPeerId = req.senderId;
    const senderName = req.senderName || 'User';
    const isSwitchingPeer = Boolean(activePrivatePeerIdRef.current && activePrivatePeerIdRef.current !== senderPeerId);

    clearP2PReconnect();
    if (privateConnectionTimeoutRef.current) {
      clearTimeout(privateConnectionTimeoutRef.current);
      privateConnectionTimeoutRef.current = null;
    }

    if (isSwitchingPeer) {
      setMessages([]);
    }

    // Sync refs immediately before peerEngine.setupConnection runs callbacks
    activePrivatePeerIdRef.current = senderPeerId;
    statusRef.current = 'connected';
    viewModeRef.current = 'private';

    setRemoteUsername(senderName);
    setActivePrivatePeerId(senderPeerId);
    setViewMode('private');
    setStatus('connected');
    loadPrivateHistory(senderPeerId);

    // Close and decline any other pending requests in queue
    incomingRequestsRef.current.forEach(otherReq => {
      if (otherReq.senderId !== senderPeerId) {
        declineIncomingRequest(otherReq);
      }
    });

    const acceptPayload = {
      id: uuidv4(),
      senderId: myIdRef.current || peerEngine.id,
      senderName: usernameRef.current || 'User',
      recipientId: senderPeerId,
      type: 'accept',
      timestamp: Date.now()
    };

    // Establish peer connection and ensure accept signal delivers both on open and via relay fallback
    if (req.conn) {
      const incomingConn = req.conn;
      if (!incomingConn.open) {
        incomingConn.once('open', () => {
          peerEngine.sendMessage(acceptPayload as any, senderPeerId);
        });
      }
      peerEngine.setupConnection(incomingConn);
    } else if (senderPeerId && !peerEngine.isPeerConnected(senderPeerId)) {
      peerEngine.connectToPeer(senderPeerId, {
        senderName: usernameRef.current,
        peerId: myIdRef.current || peerEngine.id,
        type: 'accept'
      });
    }

    setTimeout(() => {
      sendPrivateMessage(acceptPayload);
    }, 100);

    setIncomingRequests([]);
    setShowRequestsModal(false);
  };

  const handleDeclineRequest = (req: IncomingChatRequest) => {
    declineIncomingRequest(req);
    setIncomingRequests(prev => prev.filter(r => r.senderId !== req.senderId));
  };

  const handleDeclineAllRequests = () => {
    incomingRequestsRef.current.forEach(declineIncomingRequest);
    setIncomingRequests([]);
    setShowRequestsModal(false);
  };

  // Auto-prune requests older than 50 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      setIncomingRequests(prev => {
        const valid = prev.filter(r => {
          const isFresh = now - r.timestamp < 50000;
          if (!isFresh && r.conn && r.conn !== peerEngine.connection) {
            try { r.conn.close(); } catch (_) {}
          }
          return isFresh;
        });
        return valid.length === prev.length ? prev : valid;
      });
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const processPrivatePayload = (msg: any) => {
    if (!msg) return;
    const currentActivePeer = activePrivatePeerIdRef.current;

    if (msg.type === 'public-invite') {
      if (currentActivePeer && msg.senderId === currentActivePeer && statusRef.current === 'connected') {
        return;
      }
      addIncomingChatRequest({
        senderId: msg.senderId,
        senderName: msg.senderName,
        conn: null
      });
      return;
    }

    // Ignore session signals from unrelated peers while connected or connecting to someone specific
    if (currentActivePeer && msg.senderId && msg.senderId !== currentActivePeer) {
      return;
    }

    if (msg.senderId && msg.senderId !== (myIdRef.current || peerEngine.id)) {
      if (!currentActivePeer && statusRef.current === 'disconnected' && !['call_decline', 'decline', 'call_end', 'chat_leave'].includes(msg.type)) {
        activePrivatePeerIdRef.current = msg.senderId;
        setActivePrivatePeerId(msg.senderId);
      }
    }

    if (msg.type === 'user_info') {
      if (msg.senderName && (!remoteUsername || remoteUsername === 'User' || remoteUsername === currentActivePeer)) {
        setRemoteUsername(msg.senderName);
      }
      return;
    }

    if (msg.type === 'accept') {
      if (privateConnectionTimeoutRef.current) {
        clearTimeout(privateConnectionTimeoutRef.current);
        privateConnectionTimeoutRef.current = null;
      }
      const peerId = msg.senderId || currentActivePeer;
      if (peerId) {
        activePrivatePeerIdRef.current = peerId;
        setActivePrivatePeerId(peerId);
        loadPrivateHistory(peerId);
      }
      statusRef.current = 'connected';
      setRemoteUsername(msg.senderName || 'User');
      setStatus('connected');
      return;
    }
    if (msg.type === 'decline') {
      if (statusRef.current === 'connecting' && currentActivePeer && (!msg.senderId || msg.senderId === currentActivePeer)) {
        if (privateConnectionTimeoutRef.current) {
          clearTimeout(privateConnectionTimeoutRef.current);
          privateConnectionTimeoutRef.current = null;
        }
        clearP2PReconnect();
        peerEngine.disconnectChat();
        alert(`${msg.senderName || 'The user'} declined your chat request.`);
        viewModeRef.current = 'public';
        statusRef.current = 'disconnected';
        activePrivatePeerIdRef.current = '';
        setViewMode('public');
        setStatus('disconnected');
        setActivePrivatePeerId('');
      }
      return;
    }
    if (msg.type === 'chat_leave') {
      if (currentActivePeer && msg.senderId === currentActivePeer && statusRef.current !== 'disconnected') {
        clearP2PReconnect();
        if (privateConnectionTimeoutRef.current) {
          clearTimeout(privateConnectionTimeoutRef.current);
          privateConnectionTimeoutRef.current = null;
        }
        peerEngine.disconnectChat();
        statusRef.current = 'disconnected';
        activePrivatePeerIdRef.current = '';
        viewModeRef.current = 'public';
        setStatus('disconnected');
        alert(`${msg.senderName || 'The other user'} has left the private chat.`);
        setViewMode('public');
        setActivePrivatePeerId('');
        setMessages([]);
      }
      return;
    }
    if (msg.type === 'call_invite') {
      if (inCallRef.current) {
        // Automatically reply decline if user is currently already in a call
        sendPrivateMessage({
          id: uuidv4(),
          type: 'call_decline',
          recipientId: msg.senderId,
          senderName: usernameRef.current || 'User'
        });
        return;
      }
      setIncomingCallRequest({
        fromId: msg.senderId,
        fromName: msg.senderName || 'User',
        isVideo: msg.text === 'video'
      });
      ringtone.start(true);
      return;
    }
    if (msg.type === 'call_cancel') {
      ringtone.stop();
      setIncomingCallRequest(null);
      setActiveCallingUser(null);
      return;
    }
    if (msg.type === 'call_decline') {
      ringtone.stop();
      if (ringingTimeoutRef.current) {
        clearTimeout(ringingTimeoutRef.current);
        ringingTimeoutRef.current = null;
      }
      handleEndCallRef.current(true);
      setActiveCallingUser(null);
      alert(`${msg.senderName || 'The other user'} declined the call.`);
      return;
    }
    if (msg.type === 'call_end') {
      ringtone.stop();
      handleEndCallRef.current(true);
      return;
    }
    if (msg.type === 'camera_status') {
      setRemoteCameraStatus(msg.text === 'on');
      return;
    }
    if (msg.type === 'call_accept') {
      ringtone.stop();
      if (ringingTimeoutRef.current) {
        clearTimeout(ringingTimeoutRef.current);
        ringingTimeoutRef.current = null;
      }
      const isVideo = activeCallingUserRef.current?.isVideo || false;
      setIsCameraOff(!isVideo);
      setRemoteCameraStatus(isVideo);

      const bindStreamWithTrackListeners = (rStream: MediaStream) => {
        const syncTracks = () => {
          rStream.getTracks().forEach(t => { t.enabled = true; });
          setRemoteStream(new MediaStream(rStream.getTracks()));
        };
        rStream.addEventListener('addtrack', syncTracks);
        rStream.addEventListener('removetrack', syncTracks);
        syncTracks();
      };

      if (peerEngine.localStream) {
        const call = peerEngine.startCall(
          msg.senderId,
          peerEngine.localStream,
          bindStreamWithTrackListeners,
          { metadata: { callType: isVideo ? 'private-video' : 'private-voice' } }
        );
        if (call) {
          call.on('close', () => {
            handleEndCallRef.current(true);
          });
          peerEngine.callConnection = call;
          setInCall(true);
        }
      } else {
        navigator.mediaDevices.getUserMedia({ audio: true, video: isVideo })
          .then((stream) => {
            if (!isVideo) {
              const pTrack = createPlaceholderVideoTrack();
              placeholderVideoTrackRef.current = pTrack;
              stream.addTrack(pTrack);
            }
            peerEngine.localStream = stream;
            safeAttachStream(localVideoRef.current, stream, true);
            const call = peerEngine.startCall(
              msg.senderId,
              stream,
              bindStreamWithTrackListeners,
              { metadata: { callType: isVideo ? 'private-video' : 'private-voice' } }
            );
            if (call) {
              call.on('close', () => {
                handleEndCallRef.current(true);
              });
              peerEngine.callConnection = call;
              setInCall(true);
            }
          })
          .catch((err) => {
            console.error("Failed to acquire stream on call_accept:", err);
            handleCancelCallRef.current();
          });
      }
      return;
    }
    if (msg.type === 'typing_start') {
      setRemoteTyping(true);
      return;
    }
    if (msg.type === 'typing_stop') {
      setRemoteTyping(false);
      return;
    }
    if (msg.type === 'delivered') {
      setMessages(prev => {
        const updated = prev.map(m => m.id === msg.targetId && m.status !== 'read' ? { ...m, status: 'delivered' } : m);
        const peerId = activePrivatePeerIdRef.current;
        if (peerId) {
          safeSaveMessages(`malluchat_private_messages_${peerId}`, updated);
        }
        return updated;
      });
      return;
    }
    if (msg.type === 'read') {
      setMessages(prev => {
        const updated = prev.map(m => m.id === msg.targetId ? { ...m, status: 'read' } : m);
        const peerId = activePrivatePeerIdRef.current;
        if (peerId) {
          safeSaveMessages(`malluchat_private_messages_${peerId}`, updated);
        }
        return updated;
      });
      return;
    }
    if (msg.type === 'reaction') {
      setMessages(prev => {
        const updated = prev.map(m => m.id === msg.targetId ? { ...m, reaction: msg.reaction } : m);
        const peerId = activePrivatePeerIdRef.current;
        if (peerId) {
          safeSaveMessages(`malluchat_private_messages_${peerId}`, updated);
        }
        return updated;
      });
      return;
    }

    if (msg.type === 'text' || msg.type === 'voice' || msg.type === 'gif' || msg.type === 'image') {
      setRemoteTyping(false);
      setMessages(prev => {
        if (prev.some(m => m.id === msg.id)) return prev;
        const updated = [...prev, msg];
        const peerId = msg.senderId || activePrivatePeerIdRef.current;
        if (peerId) {
          safeSaveMessages(`malluchat_private_messages_${peerId}`, updated);
        }
        return updated;
      });
      receivedSound.play().catch(() => { });

      // Automatically emit delivered receipt
      sendPrivateMessage({
        id: uuidv4(),
        type: 'delivered',
        targetId: msg.id,
        timestamp: Date.now()
      });

      // Emit read receipt if currently viewing private chat
      if (viewModeRef.current === 'private') {
        sendPrivateMessage({
          id: uuidv4(),
          type: 'read',
          targetId: msg.id,
          timestamp: Date.now()
        });
      }
    }
  };

  // Call states
  const [inCall, setInCall] = useState<boolean>(false);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [isMicMuted, setIsMicMuted] = useState<boolean>(false);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);

  const inCallRef = useRef(inCall);
  inCallRef.current = inCall;
  const genderFilterRef = useRef(genderFilter);
  genderFilterRef.current = genderFilter;
  const isMatchInitiatorRef = useRef<boolean>(false);
  const placeholderVideoTrackRef = useRef<MediaStreamTrack | null>(null);
  const preAcquiredStreamRef = useRef<MediaStream | null>(null);
  const matchConnectionTimeoutRef = useRef<any>(null);
  const privateConnectionTimeoutRef = useRef<any>(null);

  const chatContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const publicMessagesEndRef = useRef<HTMLDivElement>(null);
  const isNearBottomRef = useRef<boolean>(true);
  const prevMessagesLenRef = useRef<number>(0);
  const prevPublicMessagesLenRef = useRef<number>(0);
  const [showScrollBottomBtn, setShowScrollBottomBtn] = useState<boolean>(false);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const handleLeavePrivateChatRef = useRef<() => void>(() => {});
  const activeCallingUserRef = useRef(activeCallingUser);
  activeCallingUserRef.current = activeCallingUser;
  const rateLimiter = useRef(new RateLimiter(5, 5000));

  const safeAttachStream = (
    element: HTMLMediaElement | null,
    stream: MediaStream | null,
    isMuted: boolean = false
  ) => {
    if (!element) return;
    if (!stream) {
      if (element.srcObject) {
        element.srcObject = null;
      }
      return;
    }

    if (element.srcObject !== stream) {
      element.srcObject = stream;
    }

    if (element.muted !== isMuted) {
      element.muted = isMuted;
    }

    if (element.paused) {
      const playPromise = element.play();
      if (playPromise !== undefined) {
        playPromise.catch((err) => {
          if (err.name !== 'AbortError') {
            console.warn("safeAttachStream play warning:", err);
          }
        });
      }
    }
  };

  const createPlaceholderVideoTrack = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 480;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 640, 480);
    }
    const stream = (canvas as any).captureStream(1);
    const track = stream.getVideoTracks()[0];
    track.enabled = true;
    return track;
  };

  useEffect(() => {
    if (viewMode !== 'random') return;

    const locateUser = async () => {
      // 1. Try browser Geolocation first
      if (typeof window !== 'undefined' && navigator.geolocation) {
        try {
          const position = await new Promise<GeolocationPosition>((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, {
              enableHighAccuracy: true,
              timeout: 6000,
              maximumAge: 0
            });
          });

          const { latitude, longitude } = position.coords;
          setUserCoords({ lat: latitude, lon: longitude });
          setLocationSource('GPS');

          // Find nearest major Kerala city/district
          let nearestCity = KERALA_CITIES[0];
          let minDistance = Infinity;
          KERALA_CITIES.forEach((city) => {
            const dist = parseFloat(calculateDistance(latitude, longitude, city.lat, city.lon));
            if (dist < minDistance) {
              minDistance = dist;
              nearestCity = city;
            }
          });
          setDetectedCity(nearestCity.name);
          return; // Success
        } catch (gpsError) {
          console.warn("GPS Geolocation failed or denied, trying Network fallback...", gpsError);
        }
      }

      // 2. Try IP Geolocation fallback
      try {
        const response = await fetch('https://freeipapi.com/api/json');
        if (response.ok) {
          const data = await response.json();
          if (data && typeof data.latitude === 'number' && typeof data.longitude === 'number') {
            const lat = data.latitude;
            const lon = data.longitude;
            setUserCoords({ lat, lon });
            setLocationSource('Network');

            // Find nearest major Kerala city/district
            let nearestCity = KERALA_CITIES[0];
            let minDistance = Infinity;
            KERALA_CITIES.forEach((city) => {
              const dist = parseFloat(calculateDistance(lat, lon, city.lat, city.lon));
              if (dist < minDistance) {
                minDistance = dist;
                nearestCity = city;
              }
            });
            setDetectedCity(nearestCity.name);
            return; // Success
          }
        }
      } catch (ipError) {
        console.warn("Network IP Geolocation fallback failed:", ipError);
      }

      // 3. Complete Fallback to default
      setUserCoords({ lat: 9.9312, lon: 76.2673 });
      setDetectedCity('Kochi, Kerala');
      setLocationSource('Default');
    };

    locateUser();
  }, [viewMode]);

  useEffect(() => {
    // Pulse Live Users Count
    const interval = setInterval(() => {
      setLiveUsers(prev => Math.max(375, prev + Math.floor(Math.random() * 5) - 2));
    }, 7000);
    return () => clearInterval(interval);
  }, []);



  // Call duration timer effect (runs for both real peer and demo calls)
  useEffect(() => {
    let interval: any;
    if (inCall) {
      setCallDuration(0);
      interval = setInterval(() => {
        setCallDuration(prev => prev + 1);
      }, 1000);
    } else {
      setCallDuration(0);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [inCall]);

  const formatCallTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleCallDemoUser = (user: any, isVideo: boolean = false) => {
    if (!username) {
      setShowLoginModal(true);
      return;
    }
    
    // Enrich user with locationText and calculatedDistance if missing
    const enrichedUser = { ...user, isVideo: isVideo || !!user.hasVideo };
    if (!enrichedUser.locationText || enrichedUser.calculatedDistance === undefined) {
      const sortedOnline = demoUsers
        .filter(p => {
          const matchesGender = genderFilterRef.current === 'all' || p.gender === genderFilterRef.current;
          return matchesGender && p.status === 'online';
        });
      const idx = sortedOnline.findIndex(p => p.id === user.id);
      const locInfo = getProfileLocationAndDistance(user, userCoords, idx >= 0 ? idx : 0);
      enrichedUser.locationText = locInfo.locationText;
      enrichedUser.calculatedDistance = locInfo.distance;
    }

    setActiveCallingUser(enrichedUser);
    ringtone.start();

    if (isPremium) {
      // If premium, connect call after 3 seconds of ringing
      const timeout = setTimeout(() => {
        ringtone.stop();
        setInCall(true);
        navigator.mediaDevices.getUserMedia({ audio: true, video: enrichedUser.isVideo || false })
          .then((stream) => {
            if (localVideoRef.current) {
              localVideoRef.current.srcObject = stream;
            }
            peerEngine.localStream = stream;
          })
          .catch((err) => {
            console.warn("Media stream access warning:", err);
          });
      }, 3000);
      setRingingTimeout(timeout);
    } else {
      // If not premium, manual calls to demo users always trigger the paywall!
      const timeout = setTimeout(() => {
        setPaywallTriggerReason('calling');
        setShowPaywall(true);
        ringtone.stop();
      }, 1800);
      setRingingTimeout(timeout);
    }
  };

  const handleEndCall = (stopTracks = true) => {
    if (matchConnectionTimeoutRef.current) {
      clearTimeout(matchConnectionTimeoutRef.current);
      matchConnectionTimeoutRef.current = null;
    }

    const remotePeerId = activeCallingUserRef.current?.id || activePrivatePeerIdRef.current || peerEngine.connection?.peer;
    if (remotePeerId && !remotePeerId.startsWith('demo-') && !remotePeerId.startsWith('dummy-')) {
      sendPrivateMessage({
        id: uuidv4(),
        type: 'call_end',
        recipientId: remotePeerId
      });
    }

    peerEngine.endCall(stopTracks);
    setInCall(false);
    setActiveCallingUser(null);
    setIsCameraOff(true);
    setRemoteCameraStatus(false);
    setRemoteStream(null);
    isMatchInitiatorRef.current = false;
    if (stopTracks) {
      if (preAcquiredStreamRef.current) {
        preAcquiredStreamRef.current.getTracks().forEach(t => t.stop());
        preAcquiredStreamRef.current = null;
      }
    }
    
    // Only completely disconnect private chat state if not in Private view mode and no active private partner
    if (viewModeRef.current !== 'private' && !activePrivatePeerIdRef.current) {
      statusRef.current = 'disconnected';
      setStatus('disconnected');
      setMessages([]);
    }
  };

  handleEndCallRef.current = handleEndCall;

  const handleLeavePrivateChat = () => {
    ringtone.stop();
    setIncomingCallRequest(null);
    clearP2PReconnect();
    if (privateConnectionTimeoutRef.current) {
      clearTimeout(privateConnectionTimeoutRef.current);
      privateConnectionTimeoutRef.current = null;
    }
    const targetPeerId = activePrivatePeerIdRef.current || peerEngine.connection?.peer;
    if (targetPeerId) {
      sendPrivateMessage({
        id: uuidv4(),
        type: 'chat_leave',
        recipientId: targetPeerId,
        senderName: usernameRef.current || 'User'
      });
    }
    peerEngine.disconnectChat(150);
    setInCall(false);
    setActiveCallingUser(null);
    setIsCameraOff(true);
    setRemoteCameraStatus(false);
    setRemoteStream(null);
    isMatchInitiatorRef.current = false;
    if (preAcquiredStreamRef.current) {
      preAcquiredStreamRef.current.getTracks().forEach(t => t.stop());
      preAcquiredStreamRef.current = null;
    }
    statusRef.current = 'disconnected';
    activePrivatePeerIdRef.current = '';
    viewModeRef.current = 'public';
    setStatus('disconnected');
    setActivePrivatePeerId('');
    setMessages([]);
    setViewMode('public');
  };

  handleLeavePrivateChatRef.current = handleLeavePrivateChat;

  const handleSkipCall = () => {
    const currentCallingUserId = activeCallingUser?.id;
    handleEndCall(false);
    setTimeout(() => {
      // Pick a random online demo user matching the gender filter (excluding the current one)
      const eligibleProfiles = demoUsers.filter(p => {
        const matchesGender = genderFilterRef.current === 'all' || p.gender === genderFilterRef.current;
        return matchesGender && p.status === 'online' && p.id !== currentCallingUserId;
      });
      const selectedProfile = eligibleProfiles.length > 0
        ? eligibleProfiles[Math.floor(Math.random() * eligibleProfiles.length)]
        : demoUsers.find(p => p.status === 'online' && p.id !== currentCallingUserId) || demoUsers[0];

      handleCallDemoUser(selectedProfile);
    }, 300);
  };

  const handleTurnCameraOn = () => {
    navigator.mediaDevices.getUserMedia({ video: true })
      .then((videoStream) => {
        const videoTrack = videoStream.getVideoTracks()[0];

        if (peerEngine.localStream) {
          // Remove existing video track (e.g. placeholder canvas)
          peerEngine.localStream.getVideoTracks().forEach(t => {
            peerEngine.localStream?.removeTrack(t);
          });
          peerEngine.localStream.addTrack(videoTrack);
        } else {
          peerEngine.localStream = videoStream;
        }

        // Replace track on existing sender without renegotiating
        if (peerEngine.callConnection?.peerConnection) {
          const senders = peerEngine.callConnection.peerConnection.getSenders();
          const videoSender = senders.find(s => s.track?.kind === 'video');
          if (videoSender) {
            videoSender.replaceTrack(videoTrack);
          }
        }

        safeAttachStream(localVideoRef.current, peerEngine.localStream, true);
        setIsCameraOff(false);
        const targetPeerId = activeCallingUserRef.current?.id || activePrivatePeerIdRef.current;
        sendPrivateMessage({
          id: uuidv4(),
          senderId: myId,
          senderName: username,
          type: 'camera_status',
          text: 'on',
          recipientId: targetPeerId
        });
      })
      .catch((err) => {
        alert("Could not activate camera: " + err.message);
      });
  };

  const handleTurnCameraOff = () => {
    if (peerEngine.localStream) {
      peerEngine.localStream.getVideoTracks().forEach(track => {
        track.stop();
        peerEngine.localStream?.removeTrack(track);
      });

      const pTrack = createPlaceholderVideoTrack();
      placeholderVideoTrackRef.current = pTrack;
      peerEngine.localStream.addTrack(pTrack);

      if (peerEngine.callConnection?.peerConnection) {
        const senders = peerEngine.callConnection.peerConnection.getSenders();
        const videoSender = senders.find(s => s.track?.kind === 'video');
        if (videoSender) {
          videoSender.replaceTrack(pTrack);
        }
      }
    }
    setIsCameraOff(true);
    const targetPeerId = activeCallingUserRef.current?.id || activePrivatePeerIdRef.current;
    sendPrivateMessage({
      id: uuidv4(),
      senderId: myId,
      senderName: username,
      type: 'camera_status',
      text: 'off',
      recipientId: targetPeerId
    });
  };

  const handleSwitchCamera = async () => {
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    try {
      let newStream: MediaStream;
      try {
        newStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { exact: nextFacing } },
          audio: false
        });
      } catch {
        newStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: nextFacing },
          audio: false
        });
      }

      const newVideoTrack = newStream.getVideoTracks()[0];
      if (!newVideoTrack) return;

      if (peerEngine.localStream) {
        peerEngine.localStream.getVideoTracks().forEach(t => {
          t.stop();
          peerEngine.localStream?.removeTrack(t);
        });
        peerEngine.localStream.addTrack(newVideoTrack);
      }

      if (peerEngine.callConnection?.peerConnection) {
        const senders = peerEngine.callConnection.peerConnection.getSenders();
        const videoSender = senders.find(s => s.track?.kind === 'video');
        if (videoSender) {
          videoSender.replaceTrack(newVideoTrack);
        }
      }

      if (localVideoRef.current) {
        safeAttachStream(localVideoRef.current, peerEngine.localStream, true);
      }

      setFacingMode(nextFacing);
      setIsCameraOff(false);
    } catch (err) {
      console.warn("Could not switch camera:", err);
    }
  };

  const toggleSpeaker = () => {
    setIsSpeakerMuted(prev => {
      const next = !prev;
      if (remoteAudioRef.current) {
        remoteAudioRef.current.muted = next;
      }
      return next;
    });
  };

  const handleSelectGenderFilter = (filter: 'female' | 'male' | 'all') => {
    if (filter === 'all') {
      setGenderFilter('all');
      return;
    }

    if (isPremium) {
      setGenderFilter(filter);
    } else {
      setPaywallTriggerReason('filter');
      setActiveCallingUser({ id: 'dummy-filter', name: filter === 'female' ? 'Females Only' : 'Males Only', avatar: '⭐', gender: filter });
      setShowPaywall(true);
    }
  };

  const handleCancelCall = () => {
    ringtone.stop();
    if (ringingTimeoutRef.current) {
      clearTimeout(ringingTimeoutRef.current);
      ringingTimeoutRef.current = null;
    }
    setRingingTimeout(null);

    // If it's a real private chat call, send a cancel signal
    const targetPeerId = activeCallingUser?.id || activePrivatePeerIdRef.current;
    if (targetPeerId && !targetPeerId.startsWith('demo-') && !targetPeerId.startsWith('dummy-')) {
      sendPrivateMessage({
        id: uuidv4(),
        type: 'call_cancel',
        recipientId: targetPeerId
      });
    }

    handleEndCall(true);
    setActiveCallingUser(null);
    setShowPaywall(false);
    setSelectedPlan(null);
    setPaymentScreenshot(null);
    setScreenshotFileName('');
    setVerificationSubmitted(false);
    setIsVerifyingPayment(false);
    setVerificationError(null);
    setCopiedUpi(false);
    setShowPaymentSettings(false);
    setCurrentTxnId('');
    setShowQrCode(false);
    isMatchInitiatorRef.current = false;
  };

  handleCancelCallRef.current = handleCancelCall;

  const handleAcceptCall = async () => {
    if (!incomingCallRequest) return;
    ringtone.stop();

    const isVideo = incomingCallRequest.isVideo;
    const callerId = incomingCallRequest.fromId;
    const callerName = incomingCallRequest.fromName;

    setIncomingCallRequest(null);

    try {
      // Get media stream
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: isVideo });
      if (!isVideo) {
        const pTrack = createPlaceholderVideoTrack();
        placeholderVideoTrackRef.current = pTrack;
        stream.addTrack(pTrack);
      }

      peerEngine.localStream = stream;
      if (localVideoRef.current) {
        safeAttachStream(localVideoRef.current, stream, true);
      }

      setActiveCallingUser({
        id: callerId,
        name: callerName,
        avatar: '👤',
        isVideo: isVideo
      });
      setActivePrivatePeerId(callerId);
      setRemoteUsername(callerName);
      setIsCameraOff(!isVideo);
      setRemoteCameraStatus(isVideo);
      setInCall(true);

      // Send accept signal back to initiator
      sendPrivateMessage({
        id: uuidv4(),
        type: 'call_accept',
        recipientId: callerId,
        senderId: myId,
        senderName: username
      });
    } catch (err) {
      alert("Permission denied. Could not access camera or microphone.");
      // Send decline to remote peer so they aren't stuck calling forever
      sendPrivateMessage({
        id: uuidv4(),
        type: 'call_decline',
        recipientId: callerId,
        senderId: myId,
        senderName: username
      });
    }
  };

  const handleRejectCall = () => {
    if (!incomingCallRequest) return;
    ringtone.stop();

    const callerId = incomingCallRequest.fromId;
    setIncomingCallRequest(null);

    sendPrivateMessage({
      id: uuidv4(),
      type: 'call_decline',
      recipientId: callerId,
      senderId: myId,
      senderName: username
    });
  };

  const handleVerifyPayment = () => {
    if (verificationAttempts >= 3) return;

    setVerificationSubmitted(true);
    setIsVerifyingPayment(true);
    setVerificationError(null);

    // Simulate transaction validation check
    setTimeout(() => {
      setIsVerifyingPayment(false);
      const nextAttempts = verificationAttempts + 1;
      setVerificationAttempts(nextAttempts);
      try {
        localStorage.setItem('malluchat_payment_verification_attempts', nextAttempts.toString());
      } catch (e) {}

      // Clean up dial / call triggers
      if (ringingTimeout) clearTimeout(ringingTimeout);
      setRingingTimeout(null);
      ringtone.stop();

      // DO NOT unlock feature and DO NOT show success message
      if (nextAttempts < 3) {
        const remaining = 3 - nextAttempts;
        setVerificationError(
          `Payment not verified: Suspected fake payment or Transaction ID (UTR) is not clearly visible in your screenshot. You have ${remaining} chance${remaining === 1 ? '' : 's'} remaining to submit a valid screenshot.`
        );
        // Reset uploaded file to allow user to choose another screenshot
        setPaymentScreenshot(null);
        setScreenshotFileName('');
        setVerificationSubmitted(false);
      } else {
        // 3rd attempt reached: Block further submissions permanently and display mailing option
        setVerificationError(
          `Payment not verified: Suspected fake payment or Transaction ID (UTR) is missing or unreadable. Maximum verification attempts (3/3) exceeded. Automated screenshot submission is now disabled.`
        );
        setVerificationSubmitted(true);
      }
    }, 2500);
  };

  const handleOpenSupportMail = () => {
    const supportEmail = 'teamtwingle@gmail.com';
    const planName = selectedPlan?.label || 'Premium Calling Plan';
    const planAmount = selectedPlan?.amount || 60;
    const subject = encodeURIComponent(`MalluChat Payment Verification Issue - Plan ₹${planAmount}`);
    const body = encodeURIComponent(
`Hello MalluChat Support Team,

My automated payment verification failed because the transaction ID / UTR could not be validated automatically (3 verification attempts exceeded).

Please manually verify my attached payment screenshot and credit my account access.

--- Transaction & Account Details ---
• User / Device ID: ${myId}
• Reference ID: ${currentTxnId || 'MC' + Date.now()}
• Selected Plan: ${planName} (₹${planAmount})
• Target UPI ID: ${targetUpiId}
• Date & Time: ${new Date().toLocaleString()}

[NOTE]: I have attached my official payment receipt screenshot showing the full 12-digit UPI UTR / Transaction reference number to this email.

Thank you!`
    );
    window.location.href = `mailto:${supportEmail}?subject=${subject}&body=${body}`;
  };

  const handleCopySupportEmail = () => {
    navigator.clipboard.writeText('teamtwingle@gmail.com');
    setCopiedSupportEmail(true);
    setTimeout(() => setCopiedSupportEmail(false), 2000);
  };

  const downloadUpiQrCode = async (amount: number, planLabel: string, txnId: string) => {
    const upiUrl = `upi://pay?pa=${encodeURIComponent(targetUpiId)}&pn=MalluChat&mc=5734&tr=${txnId}&am=${amount}&cu=INR&tn=MalluChat%20Plan%20${encodeURIComponent(planLabel)}`;
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=350x350&data=${encodeURIComponent(upiUrl)}`;
    try {
      const response = await fetch(qrUrl);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `malluchat_payment_qr_${amount}_rupees.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
    } catch (e) {
      console.error("Failed to download QR code image", e);
    }
  };

  const handleSelectPlan = (plan: { amount: number; duration: string; label: string }) => {
    setSelectedPlan(plan);
    setPaymentScreenshot(null);
    setScreenshotFileName('');
    setVerificationSubmitted(false);
    setVerificationError(null);

    const newTxnId = 'MC' + Date.now() + Math.floor(Math.random() * 1000);
    setCurrentTxnId(newTxnId);

    downloadUpiQrCode(plan.amount, plan.label, newTxnId);
  };

  const handleCopyUpi = () => {
    navigator.clipboard.writeText(targetUpiId);
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2000);
  };

  useEffect(() => {
    const interval = setInterval(() => {
      setDemoUsers(prev => {
        return prev.map(user => {
          if (Math.random() < 0.15) {
            return {
              ...user,
              status: user.status === 'online' ? 'offline' : 'online'
            };
          }
          return user;
        });
      });
    }, 7000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handlePageHide = (event: PageTransitionEvent) => {
      if (!event.persisted) {
        peerEngine.destroy();
      }
    };
    window.addEventListener('pagehide', handlePageHide);

    let isUnmounted = false;

    // Resolve both inline JSON envelopes and >4KB ntfy.sh attachment.json envelopes
    const resolveNtfyPayload = async (envelope: any): Promise<any | null> => {
      if (!envelope) return null;
      if (typeof envelope.message === 'string') {
        try {
          const parsedMsg = JSON.parse(envelope.message);
          if (parsedMsg && typeof parsedMsg === 'object') {
            return parsedMsg;
          }
        } catch {
          // Non-JSON message text — check for attachment.json below
        }
      }
      const attUrl = envelope.attachment?.url;
      const attName = String(envelope.attachment?.name || '').toLowerCase();
      const attType = String(envelope.attachment?.type || '').toLowerCase();
      if (
        typeof attUrl === 'string' &&
        attUrl.startsWith('https://') &&
        (attName.endsWith('.json') || attType === 'application/json')
      ) {
        try {
          const res = await fetch(attUrl);
          if (!res.ok || isUnmounted) return null;
          const parsedAtt = await res.json();
          if (parsedAtt && typeof parsedAtt === 'object') {
            return parsedAtt;
          }
        } catch {
          // Ignore malformed or expired attachment payload
        }
      }
      return null;
    };

    const handleIncomingRoomPayload = (payload: any) => {
      if (!payload || isUnmounted) return;
      if (payload.isPrivate) {
        const currentMyId = myIdRef.current || peerEngine.id;
        const isTargetedToMe = Boolean(
          payload.recipientId &&
          currentMyId &&
          payload.recipientId === currentMyId
        );
        const isFromActivePeerWithoutRecipient = Boolean(
          !payload.recipientId &&
          payload.senderId &&
          activePrivatePeerIdRef.current &&
          payload.senderId === activePrivatePeerIdRef.current &&
          viewModeRef.current === 'private'
        );
        if ((isTargetedToMe || isFromActivePeerWithoutRecipient) && payload.senderId !== currentMyId) {
          processPrivatePayload(payload);
        }
        return;
      }

      if (isPublicChatMessage(payload)) {
        setPublicMessages(prev => {
          if (prev.find(m => m.id === payload.id)) return prev;
          const updated = [...prev, payload].filter(isPublicChatMessage);
          safeSaveMessages('malluchat_public_messages', updated);
          return updated;
        });
      }
    };

    // Fetch cached messages from our hosted backend to load history
    const fetchHistoryUrl = isDev
      ? `${BACKEND_URL}/api/messages`
      : 'https://ntfy.sh/malluchat_global_room_v4/json?poll=1';

    fetch(fetchHistoryUrl)
      .then(res => isDev ? res.json() : res.text())
      .then(async (data) => {
        if (isUnmounted) return;
        let messages: any[] = [];
        if (isDev) {
          if (Array.isArray(data)) messages = data;
        } else {
          // Parse JSON Lines from ntfy, including attachment.json payloads >4KB
          const envelopes = (data as string)
            .split('\n')
            .filter(line => line.trim() !== '')
            .map(line => {
              try {
                const parsed = JSON.parse(line);
                return parsed?.event === 'message' ? parsed : null;
              } catch {
                return null;
              }
            })
            .filter((env): env is any => env !== null);

          const resolved = await Promise.all(envelopes.map(resolveNtfyPayload));
          messages = resolved.filter((m): m is any => m !== null);
        }

        if (!isUnmounted && messages.length > 0) {
          const chatOnlyMessages = messages.filter(m => isPublicChatMessage(m));
          if (chatOnlyMessages.length > 0) {
            setPublicMessages(prev => {
              const newMsgs = chatOnlyMessages.filter(fm => !prev.some(pm => pm.id === fm.id));
              if (newMsgs.length === 0) return prev;
              const updated = [...prev, ...newMsgs].filter(isPublicChatMessage).sort((a, b) => a.timestamp - b.timestamp);
              safeSaveMessages('malluchat_public_messages', updated);
              return updated;
            });
          }
        }
      })
      .catch(err => console.error("Failed to load message history:", err));



    // Setup Global Public Chat via custom WebSocket with auto-reconnect
    let ws: WebSocket | null = null;
    let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;

    const connectWebSocket = () => {
      if (isUnmounted) return;
      if (reconnectTimeout) {
        clearTimeout(reconnectTimeout);
        reconnectTimeout = null;
      }
      if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
        return;
      }

      const currentWs = new WebSocket(WS_URL);
      ws = currentWs;

      currentWs.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.event === 'user_count') {
            setLiveUsers(400 + (data.count || 0));
            return;
          }
          if (data.event === 'message') {
            resolveNtfyPayload(data)
              .then((payload) => {
                if (payload) {
                  handleIncomingRoomPayload(payload);
                }
              })
              .catch(() => { });
          }
        } catch { }
      };

      currentWs.onclose = () => {
        if (ws !== currentWs) return;
        ws = null;
        if (!isUnmounted) {
          console.log("WebSocket disconnected. Reconnecting in 3 seconds...");
          reconnectTimeout = setTimeout(connectWebSocket, 3000);
        }
      };

      currentWs.onerror = (err) => {
        if (ws !== currentWs) return;
        console.error("WebSocket error:", err);
        currentWs.close();
      };
    };

    connectWebSocket();

    const scheduleP2PReconnect = (immediate = false) => {
      if (isUnmounted) return;
      if (statusRef.current !== 'connected' || !activePrivatePeerIdRef.current) return;
      if (peerEngine.isPeerConnected(activePrivatePeerIdRef.current)) {
        clearP2PReconnect();
        return;
      }
      if (p2pReconnectTimerRef.current) {
        if (!immediate) return;
        clearTimeout(p2pReconnectTimerRef.current);
        p2pReconnectTimerRef.current = null;
      }

      const attempt = p2pReconnectAttemptsRef.current;
      const localPeerId = myIdRef.current || peerEngine.id;
      const isPreferredInitiator = localPeerId > activePrivatePeerIdRef.current;
      const baseDelay = immediate ? 250 : (isPreferredInitiator ? 900 : 2400);
      const delay = attempt === 0 ? baseDelay : Math.min(3000 * Math.pow(2, attempt - 1), 20000);
      p2pReconnectAttemptsRef.current = Math.min(attempt + 1, 5);

      p2pReconnectTimerRef.current = setTimeout(() => {
        p2pReconnectTimerRef.current = null;
        if (isUnmounted) return;
        const targetPeerId = activePrivatePeerIdRef.current;
        if (statusRef.current === 'connected' && targetPeerId && !peerEngine.isPeerConnected(targetPeerId)) {
          try {
            peerEngine.ensureSignalingConnected();
            peerEngine.connectToPeer(targetPeerId, {
              senderName: usernameRef.current || 'User',
              peerId: myIdRef.current || peerEngine.id,
              type: 'reconnect'
            });
          } catch (e) {
            console.warn("Background P2P reconnect error:", e);
          }
          scheduleP2PReconnect(false);
        }
      }, delay);
    };

    const handleResumeConnection = () => {
      if (isUnmounted) return;
      connectWebSocket();
      peerEngine.ensureSignalingConnected();
      if (statusRef.current === 'connected' && activePrivatePeerIdRef.current && !peerEngine.isPeerConnected(activePrivatePeerIdRef.current)) {
        scheduleP2PReconnect(true);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        handleResumeConnection();
      }
    };

    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        handleResumeConnection();
      }
    };

    window.addEventListener('online', handleResumeConnection);
    window.addEventListener('pageshow', handlePageShow);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Setup PeerJS for Private Chat only if not initialized
    if (!peerEngine.peer || peerEngine.peer.destroyed) {
      peerEngine.initialize(
        (id) => {
          myIdRef.current = id;
          setMyId(id);
        },
        (err: any) => {
          console.error("PeerJS Error:", err);
          if (err?.type === 'peer-unavailable') {
            console.warn("PeerJS peer-unavailable; falling back to server relay channel");
          }
        },
        (assignedId) => {
          myIdRef.current = assignedId;
          setMyId(assignedId);
        }
      );
    } else if (peerEngine.id) {
      myIdRef.current = peerEngine.id;
      setMyId(peerEngine.id);
    }

    peerEngine.onConnected = () => {
      clearP2PReconnect();
      if (privateConnectionTimeoutRef.current) {
        clearTimeout(privateConnectionTimeoutRef.current);
        privateConnectionTimeoutRef.current = null;
      }

      const remotePeerId = peerEngine.connection?.peer;
      const isPendingIncomingFromThisPeer = remotePeerId
        ? incomingRequestsRef.current.some(r => r.senderId === remotePeerId)
        : false;

      // If we are the recipient of an incoming chat request from this peer, do not mark connected until accepted
      if (isPendingIncomingFromThisPeer && statusRef.current !== 'connected') {
        console.log("Connection opened but waiting for user to click Accept");
        return;
      }

      // If we are the initiator/connector in a private space, we wait for the recipient to send us the 'accept' signal!
      if (viewModeRef.current === 'private' && statusRef.current === 'connecting') {
        console.log("Private connection opened; waiting for accept signal from the other peer");
        return;
      }

      statusRef.current = 'connected';
      setStatus('connected');

      if (isMatchInitiatorRef.current && remotePeerId) {
        randomMatchActiveRef.current = remotePeerId;

        // Send matchmaking handshake immediately over P2P data connection
        setTimeout(() => {
          peerEngine.sendMessage({
            id: uuidv4(),
            senderId: myIdRef.current || peerEngine.id,
            senderName: usernameRef.current || 'Anonymous',
            type: 'random_match_handshake' as any,
            timestamp: Date.now()
          } as any);
        }, 300);

        const stream = preAcquiredStreamRef.current;
        if (stream) {
          const bindStreamWithTrackListeners = (rStream: MediaStream) => {
            const syncTracks = () => {
              rStream.getTracks().forEach(t => { t.enabled = true; });
              setRemoteStream(new MediaStream(rStream.getTracks()));
            };
            rStream.addEventListener('addtrack', syncTracks);
            rStream.addEventListener('removetrack', syncTracks);
            syncTracks();
          };
          peerEngine.startCall(remotePeerId, stream, bindStreamWithTrackListeners, {
            metadata: { callType: 'private-video' }
          });
          setInCall(true);
          if (matchConnectionTimeoutRef.current) {
            clearTimeout(matchConnectionTimeoutRef.current);
            matchConnectionTimeoutRef.current = null;
          }
          setActiveCallingUser({ id: remotePeerId, name: 'Matched User', avatar: '👤' });
        } else {
          console.error("No pre-acquired stream found for matchmaking initiator B");
          setInCall(true);
          if (matchConnectionTimeoutRef.current) {
            clearTimeout(matchConnectionTimeoutRef.current);
            matchConnectionTimeoutRef.current = null;
          }
          setActiveCallingUser({ id: remotePeerId, name: 'Matched User', avatar: '👤' });
        }
        return;
      }

      if (remotePeerId) {
        activePrivatePeerIdRef.current = remotePeerId;
        setActivePrivatePeerId(remotePeerId);
        loadPrivateHistory(remotePeerId);
      }
      setTimeout(() => {
        peerEngine.sendMessage({
          id: uuidv4(),
          senderId: myIdRef.current || peerEngine.id,
          senderName: usernameRef.current || 'User',
          type: 'user_info',
          timestamp: Date.now()
        } as any, remotePeerId);
      }, 500);
    };

    peerEngine.onDisconnected = () => {
      console.warn("PeerEngine P2P DataConnection closed. Seamlessly continuing via backend relay...");
      if (statusRef.current === 'connected' && activePrivatePeerIdRef.current) {
        scheduleP2PReconnect(false);
      }
    };

    peerEngine.onConnectionRequest = (conn, metadata) => {
      const senderId = (typeof metadata?.peerId === 'string' && metadata.peerId) ? metadata.peerId : conn.peer;
      const senderName = (typeof metadata?.senderName === 'string' && metadata.senderName) ? metadata.senderName : 'Anonymous';

      if (metadata?.type === 'decline') {
        if (statusRef.current === 'connecting' && activePrivatePeerIdRef.current === senderId) {
          if (privateConnectionTimeoutRef.current) {
            clearTimeout(privateConnectionTimeoutRef.current);
            privateConnectionTimeoutRef.current = null;
          }
          clearP2PReconnect();
          peerEngine.disconnectChat();
          alert(`${senderName} declined your chat request.`);
          viewModeRef.current = 'public';
          statusRef.current = 'disconnected';
          activePrivatePeerIdRef.current = '';
          setViewMode('public');
          setStatus('disconnected');
          setActivePrivatePeerId('');
        }
        try { conn.close(); } catch (_) {}
        return;
      }

      // Seamlessly accept P2P reconnection from the active private chat partner without raising a new request popup
      if (statusRef.current === 'connected' && activePrivatePeerIdRef.current && senderId === activePrivatePeerIdRef.current) {
        clearP2PReconnect();
        setIncomingRequests(prev => prev.filter(r => r.senderId !== senderId));
        peerEngine.setupConnection(conn);
        return;
      }

      // Automatically reject incoming connections if already chatting with someone else
      if (
        (statusRef.current === 'connected' && activePrivatePeerIdRef.current && activePrivatePeerIdRef.current !== senderId) ||
        (peerEngine.connection && peerEngine.connection.open && peerEngine.connection.peer !== conn.peer)
      ) {
        try { conn.close(); } catch (_) {}
        peerEngine.sendDeclineRequest(senderId, { type: 'decline', senderName: usernameRef.current, reason: 'busy' });
        return;
      }

      // Auto remove pending request if caller closes before acceptance (ignore if already promoted to active connection)
      conn.on('close', () => {
        if (peerEngine.connection !== conn) {
          setIncomingRequests(prev => prev.filter(r => r.senderId !== senderId));
        }
      });

      addIncomingChatRequest({
        senderId,
        senderName,
        conn
      });
    };

    peerEngine.onMessage = (msg: any) => {
      processPrivatePayload(msg);
    };

    peerEngine.onCallReceived = (call) => {
      const callType = call.metadata?.callType;
      const isVideo = callType === 'private-video' || activeCallingUserRef.current?.isVideo || incomingCallRequestRef.current?.isVideo || false;

      setIsCameraOff(!isVideo);
      setRemoteCameraStatus(isVideo);

      call.on('close', () => {
        handleEndCallRef.current(true);
      });

      const bindStreamWithTrackListeners = (rStream: MediaStream) => {
        const syncTracks = () => {
          rStream.getTracks().forEach(t => { t.enabled = true; });
          setRemoteStream(new MediaStream(rStream.getTracks()));
        };
        rStream.addEventListener('addtrack', syncTracks);
        rStream.addEventListener('removetrack', syncTracks);
        syncTracks();
      };

      if (peerEngine.localStream) {
        // Automatically answer since the user already accepted via the incoming call request UI modal!
        call.on('stream', bindStreamWithTrackListeners);
        call.answer(peerEngine.localStream);
        peerEngine.callConnection = call;
        setInCall(true);
      } else {
        // Fallback to window confirm if stream is not pre-acquired
        if (window.confirm(`Incoming ${isVideo ? 'video' : 'voice'} call! Accept?`)) {
          navigator.mediaDevices.getUserMedia({ audio: true, video: isVideo }).then((stream) => {
            if (!isVideo) {
              const pTrack = createPlaceholderVideoTrack();
              placeholderVideoTrackRef.current = pTrack;
              stream.addTrack(pTrack);
            }

            peerEngine.localStream = stream;
            safeAttachStream(localVideoRef.current, stream, true);

            call.on('stream', bindStreamWithTrackListeners);
            call.answer(stream);
            peerEngine.callConnection = call;
            setInCall(true);
          }).catch(() => {
            alert("Permission denied. Could not start media devices.");
            call.close();
            handleEndCallRef.current(true);
          });
        } else {
          call.close();
          handleEndCallRef.current(true);
        }
      }
    };

    peerEngine.onCallEnded = () => {
      setInCall(false);
      setRemoteStream(null);
      setIsMicMuted(false);
      setIsCameraOff(true);
      setRemoteCameraStatus(false);
      randomMatchActiveRef.current = null;
    };

    return () => {
      isUnmounted = true;
      clearP2PReconnect();
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('online', handleResumeConnection);
      window.removeEventListener('pageshow', handlePageShow);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      peerEngine.destroy();
      if (ws) ws.close();
    };
  }, []);

  useEffect(() => {
    // Run cleanup on mount
    clearOldMessages();

    // Periodic cleanup of state & storage (every 10 seconds)
    const interval = setInterval(() => {
      const now = Date.now();
      const limit = 86400000;

      // Filter publicMessages state
      setPublicMessages(prev => {
        const filtered = prev.filter(m => now - m.timestamp < limit);
        if (filtered.length !== prev.length) {
          safeSaveMessages('malluchat_public_messages', filtered);
        }
        return filtered;
      });

      // Filter privateMessages state
      setMessages(prev => {
        const filtered = prev.filter(m => now - m.timestamp < limit);
        const remotePeerId = activePrivatePeerIdRef.current || peerEngine.connection?.peer;
        if (remotePeerId && filtered.length !== prev.length) {
          safeSaveMessages(`malluchat_private_messages_${remotePeerId}`, filtered);
        }
        return filtered;
      });
    }, 10000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    let interval: any;
    if (isRecording) {
      setRecordingTime(0);
      interval = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isRecording]);

  useEffect(() => {
    if (viewMode && isRecording && mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      isCancelingVoiceRef.current = true;
      mediaRecorderRef.current.stop();
    }
  }, [viewMode]);

  useEffect(() => {
    if (!enlargedGifUrl) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEnlargedGifUrl(null);
        setEnlargedFallbackUrl(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enlargedGifUrl]);

  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        isCancelingVoiceRef.current = true;
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore stop errors on unmount
        }
      }
      if (recordingStreamRef.current) {
        recordingStreamRef.current.getTracks().forEach(t => t.stop());
        recordingStreamRef.current = null;
      }
    };
  }, []);

  const scrollToBottom = (force: boolean = false) => {
    if (force) {
      isNearBottomRef.current = true;
      setUnreadCount(0);
      setShowScrollBottomBtn(false);
    }
    const container = chatContainerRef.current;
    if (container) {
      container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
    } else {
      const targetRef = viewMode === 'public' ? publicMessagesEndRef : messagesEndRef;
      targetRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  useEffect(() => {
    if (showLoginModal) {
      setLoginName(username || '');
      setLoginError('');
    }
  }, [showLoginModal, username]);

  const handleChatScroll = () => {
    const container = chatContainerRef.current;
    if (!container) return;
    const distanceFromBottom = container.scrollHeight - container.scrollTop - container.clientHeight;
    const isAtBottom = distanceFromBottom <= 120;
    isNearBottomRef.current = isAtBottom;
    setShowScrollBottomBtn(!isAtBottom);
    if (isAtBottom) {
      setUnreadCount(0);
    }
  };

  useEffect(() => {
    if (viewMode !== 'private') return;
    const isNewMessage = messages.length > prevMessagesLenRef.current;
    prevMessagesLenRef.current = messages.length;

    if (isNearBottomRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      setUnreadCount(0);
    } else if (isNewMessage) {
      setUnreadCount(prev => prev + 1);
    }
  }, [messages, remoteTyping]);

  useEffect(() => {
    if (viewMode !== 'public') return;
    const isNewMessage = publicMessages.length > prevPublicMessagesLenRef.current;
    prevPublicMessagesLenRef.current = publicMessages.length;

    if (isNearBottomRef.current) {
      publicMessagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      setUnreadCount(0);
    } else if (isNewMessage) {
      setUnreadCount(prev => prev + 1);
    }
  }, [publicMessages]);

  useEffect(() => {
    isNearBottomRef.current = true;
    setUnreadCount(0);
    setShowScrollBottomBtn(false);
    prevMessagesLenRef.current = messages.length;
    prevPublicMessagesLenRef.current = publicMessages.length;
    const timer = setTimeout(() => {
      scrollToBottom(true);
    }, 100);
    return () => clearTimeout(timer);
  }, [viewMode, status]);

  useEffect(() => {
    const createTwingleAdMessage = () => ({
      id: `twingle-sponsor-${Date.now()}`,
      senderId: 'system-ad-twingle',
      senderName: 'Twingle.online',
      type: 'twingle-ad',
      text: 'THE BEST MALLU DATING APP',
      timestamp: Date.now()
    });

    const twingleTimer = window.setTimeout(() => {
      hasTwingleAdFiredRef.current = true;
      const adMsg = createTwingleAdMessage();

      setPublicMessages((prev) => {
        if (prev.some((m) => m.type === 'twingle-ad')) return prev;
        return [...prev, adMsg];
      });

      if (statusRef.current === 'connected') {
        hasInjectedTwinglePrivateRef.current = true;
        setMessages((prev) => {
          if (prev.some((m) => m.type === 'twingle-ad')) return prev;
          return [...prev, adMsg];
        });
      }
    }, 16 * 1000);

    return () => window.clearTimeout(twingleTimer);
  }, []);

  useEffect(() => {
    if (
      hasTwingleAdFiredRef.current &&
      !hasInjectedTwinglePrivateRef.current &&
      viewMode === 'private' &&
      status === 'connected'
    ) {
      hasInjectedTwinglePrivateRef.current = true;
      const adMsg = {
        id: `twingle-sponsor-${Date.now()}`,
        senderId: 'system-ad-twingle',
        senderName: 'Twingle.online',
        type: 'twingle-ad',
        text: 'THE BEST MALLU DATING APP',
        timestamp: Date.now()
      };
      setMessages((prev) => {
        if (prev.some((m) => m.type === 'twingle-ad')) return prev;
        return [...prev, adMsg];
      });
    }
  }, [viewMode, status]);

  useEffect(() => {
    const handleHash = () => {
      if (window.location.hash === '#admin') {
        if (!isAdminAuth) {
          setShowAdminLogin(true);
          setShowAdminPanel(false);
        } else {
          setShowAdminLogin(false);
          setShowAdminPanel(true);
        }
      } else {
        setShowAdminLogin(false);
        setShowAdminPanel(false);
      }
    };
    handleHash();
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, [isAdminAuth]);

  useEffect(() => {
    if (remoteAudioRef.current) {
      safeAttachStream(remoteAudioRef.current, remoteStream, isSpeakerMuted);
      if (remoteStream) {
        remoteAudioRef.current.play().catch((err) => {
          if (err.name !== 'AbortError') {
            console.warn("Audio autoplay pending user gesture:", err);
          }
          const unlock = () => {
            remoteAudioRef.current?.play().catch(() => {});
            window.removeEventListener('click', unlock);
            window.removeEventListener('touchstart', unlock);
          };
          window.addEventListener('click', unlock, { once: true });
          window.addEventListener('touchstart', unlock, { once: true });
        });
      }
    }

    const mainStream = isSwappedVideo ? (peerEngine.localStream || remoteStream) : remoteStream;
    const pipStream = isSwappedVideo ? remoteStream : peerEngine.localStream;

    if (remoteVideoRef.current) {
      safeAttachStream(remoteVideoRef.current, mainStream, true);
    }
    if (localVideoRef.current) {
      safeAttachStream(localVideoRef.current, pipStream, true);
    }
  }, [remoteStream, peerEngine.localStream, inCall, viewMode, remoteCameraStatus, isCameraOff, isSwappedVideo, isSpeakerMuted]);

  const handleStartTyping = () => {
    if (viewMode !== 'private' || status !== 'connected') return;
    const targetPeerId = activePrivatePeerIdRef.current || peerEngine.connection?.peer;
    if (!targetPeerId || !peerEngine.isPeerConnected(targetPeerId)) return;

    const now = Date.now();
    if (now - lastTypingSentAtRef.current > 1500) {
      lastTypingSentAtRef.current = now;
      peerEngine.sendMessage({
        id: uuidv4(),
        senderId: myIdRef.current || peerEngine.id,
        senderName: usernameRef.current || 'User',
        type: 'typing_start',
        timestamp: now
      }, targetPeerId);
    }

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      if (peerEngine.isPeerConnected(targetPeerId)) {
        peerEngine.sendMessage({
          id: uuidv4(),
          senderId: myIdRef.current || peerEngine.id,
          senderName: usernameRef.current || 'User',
          type: 'typing_stop',
          timestamp: Date.now()
        }, targetPeerId);
      }
    }, 2500);
  };

  const getVoiceExtension = (mime: string): string => {
    const m = (mime || '').toLowerCase();
    if (m.includes('mp4') || m.includes('m4a')) return 'mp4';
    if (m.includes('ogg')) return 'ogg';
    if (m.includes('mpeg') || m.includes('mp3')) return 'mp3';
    if (m.includes('aac')) return 'aac';
    if (m.includes('wav')) return 'wav';
    return 'webm';
  };

  const startRecording = async () => {
    if (isStartingRecordingRef.current || isRecording || isSendingVoice) return;
    isStartingRecordingRef.current = true;

    try {
      if (!usernameRef.current) {
        setShowLoginModal(true);
        return;
      }

      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        alert('Voice recording is not supported in this browser.');
        return;
      }

      // Sniff supported MIME type (Cross-browser / iOS Safari / Android / Desktop compatibility)
      let selectedMimeType = '';
      if (typeof MediaRecorder.isTypeSupported === 'function') {
        const candidates = [
          'audio/webm;codecs=opus',
          'audio/webm',
          'audio/ogg;codecs=opus',
          'audio/mp4',
          'audio/aac',
          'audio/wav',
        ];
        selectedMimeType = candidates.find((type) => MediaRecorder.isTypeSupported(type)) || '';
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordingStreamRef.current = stream;

      let mediaRecorder: MediaRecorder;
      try {
        const opts: MediaRecorderOptions = { audioBitsPerSecond: 32000 };
        if (selectedMimeType) opts.mimeType = selectedMimeType;
        mediaRecorder = new MediaRecorder(stream, opts);
      } catch (err) {
        console.warn("Failed to construct MediaRecorder with custom options, falling back:", err);
        try {
          mediaRecorder = selectedMimeType
            ? new MediaRecorder(stream, { mimeType: selectedMimeType })
            : new MediaRecorder(stream);
        } catch {
          mediaRecorder = new MediaRecorder(stream);
        }
      }

      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];
      isCancelingVoiceRef.current = false;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onerror = (event) => {
        console.error('MediaRecorder error:', event);
        stream.getTracks().forEach(t => t.stop());
        recordingStreamRef.current = null;
        mediaRecorderRef.current = null;
        setIsRecording(false);
        setRecordingTime(0);
      };

      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        recordingStreamRef.current = null;
        mediaRecorderRef.current = null;
        setIsRecording(false);
        setRecordingTime(0);

        if (isCancelingVoiceRef.current || audioChunksRef.current.length === 0) {
          audioChunksRef.current = [];
          return;
        }

        const recordedSeconds = Math.max(1, Math.round((Date.now() - recordingStartTimeRef.current) / 1000));
        const chunkType = (audioChunksRef.current[0] as Blob | undefined)?.type || '';
        const finalMimeType = mediaRecorder.mimeType || chunkType || selectedMimeType || 'audio/webm';
        const extension = getVoiceExtension(finalMimeType);
        const audioBlob = new Blob(audioChunksRef.current, { type: finalMimeType });
        audioChunksRef.current = [];

        if (audioBlob.size < 100) {
          alert('Voice recording was too short. Please try again.');
          return;
        }

        setIsSendingVoice(true);
        try {
          const uploadedUrl = await uploadMediaBlob(audioBlob, `voice_${uuidv4().substring(0, 8)}.${extension}`);
          const voicePayloadSrc = uploadedUrl || await blobToDataUrl(audioBlob);
          const replySnapshot = replyingToRef.current;

          const baseMsg: any = {
            id: uuidv4(),
            senderId: myIdRef.current || peerEngine.id,
            senderName: usernameRef.current || 'User',
            type: 'voice',
            voiceBlob: voicePayloadSrc,
            duration: recordedSeconds,
            timestamp: Date.now(),
            replyToId: replySnapshot?.id,
            replyText: replySnapshot?.text || 'Voice Message'
          };

          if (viewModeRef.current === 'public') {
            setPublicMessages(prev => {
              const updated = [...prev, baseMsg];
              safeSaveMessages('malluchat_public_messages', updated);
              return updated;
            });

            fetch(POST_URL, {
              method: 'POST',
              body: JSON.stringify(baseMsg)
            })
              .then((res) => {
                if (!res.ok) {
                  console.warn('Public voice message publish returned HTTP', res.status);
                }
              })
              .catch(() => { });
            sentSound.play().catch(() => { });
          } else {
            const remotePeerId = activePrivatePeerIdRef.current || peerEngine.connection?.peer;
            if (!remotePeerId) {
              alert('Private chat is not connected right now.');
              return;
            }
            const privateVoiceMsg = {
              ...baseMsg,
              isPrivate: true,
              recipientId: remotePeerId,
              status: 'sent'
            };

            sendPrivateMessage(privateVoiceMsg);

            setMessages(prev => {
              const updated = [...prev, privateVoiceMsg];
              safeSaveMessages(`malluchat_private_messages_${remotePeerId}`, updated);
              return updated;
            });
            if (peerEngine.isPeerConnected(remotePeerId)) {
              peerEngine.sendMessage({
                id: uuidv4(),
                senderId: myIdRef.current || peerEngine.id,
                senderName: usernameRef.current || 'User',
                type: 'typing_stop',
                timestamp: Date.now()
              }, remotePeerId);
            }
            sentSound.play().catch(() => { });
          }

          setReplyingTo(null);
          scrollToBottom(true);
        } catch (err) {
          console.error('Failed to process voice message:', err);
          alert('Failed to send voice message. Please try again.');
        } finally {
          setIsSendingVoice(false);
        }
      };

      recordingStartTimeRef.current = Date.now();
      mediaRecorder.start(250);
      setIsRecording(true);
    } catch (e: any) {
      if (e?.name === 'NotFoundError' || e?.name === 'DevicesNotFoundError') {
        alert('No microphone found on this device.');
      } else {
        alert('Microphone access is required for voice messages.');
      }
    } finally {
      isStartingRecordingRef.current = false;
    }
  };

  const stopRecordingAndSend = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const cancelRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      isCancelingVoiceRef.current = true;
      mediaRecorderRef.current.stop();
    }
  };

  const CustomAudioPlayer = ({ src, isMine, durationHint }: { src: string; isMine: boolean; durationHint?: number }) => {
    const playerId = useId();
    const audioRef = useRef<HTMLAudioElement>(null);
    const objectUrlRef = useRef<string | null>(null);
    const [resolvedSrc, setResolvedSrc] = useState<string>(src);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isLoadingAudio, setIsLoadingAudio] = useState(false);
    const [audioError, setAudioError] = useState<string | null>(null);
    const [progress, setProgress] = useState(0);
    const [duration, setDuration] = useState<number>(durationHint && isFinite(durationHint) && durationHint > 0 ? durationHint : 0);
    const [currentTime, setCurrentTime] = useState<number>(0);

    useEffect(() => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
      setResolvedSrc(src);
      setIsPlaying(false);
      setIsLoadingAudio(false);
      setAudioError(null);
      setProgress(0);
      setCurrentTime(0);
      setDuration(durationHint && isFinite(durationHint) && durationHint > 0 ? durationHint : 0);

      return () => {
        if (objectUrlRef.current) {
          URL.revokeObjectURL(objectUrlRef.current);
          objectUrlRef.current = null;
        }
      };
    }, [src, durationHint]);

    useEffect(() => {
      const handleOtherPlayerStart = (event: Event) => {
        const activeId = (event as CustomEvent<string>).detail;
        if (activeId !== playerId && audioRef.current && !audioRef.current.paused) {
          audioRef.current.pause();
          setIsPlaying(false);
        }
      };
      window.addEventListener('malluchat-audio-play', handleOtherPlayerStart);
      return () => window.removeEventListener('malluchat-audio-play', handleOtherPlayerStart);
    }, [playerId]);

    useEffect(() => {
      const audio = audioRef.current;
      if (!audio) return;

      let probingInfinity = false;

      const updateDurationFromAudio = () => {
        const dur = audio.duration;
        if (dur && isFinite(dur) && dur > 0) {
          setDuration(dur);
          return true;
        }
        return false;
      };

      const updateProgress = () => {
        if (probingInfinity) return;
        setCurrentTime(audio.currentTime);
        const dur = (audio.duration && isFinite(audio.duration) && audio.duration > 0)
          ? audio.duration
          : duration;
        if (dur && isFinite(dur) && dur > 0) {
          if (audio.duration && isFinite(audio.duration)) setDuration(audio.duration);
          setProgress(Math.min(100, (audio.currentTime / dur) * 100));
        }
      };

      const handleLoadedMetadata = () => {
        if (updateDurationFromAudio()) return;
        // Workaround for Chromium WebM recordings reporting Infinity duration
        if (audio.duration === Infinity && audio.paused && audio.currentTime === 0) {
          probingInfinity = true;
          const finishProbe = () => {
            probingInfinity = false;
            updateDurationFromAudio();
            audio.currentTime = 0;
            setCurrentTime(0);
            setProgress(0);
          };
          audio.addEventListener('timeupdate', finishProbe, { once: true });
          try {
            audio.currentTime = 1e101;
          } catch {
            probingInfinity = false;
          }
        }
      };

      const handleEnded = () => {
        setIsPlaying(false);
        setProgress(0);
        setCurrentTime(0);
      };

      const handlePause = () => {
        setIsPlaying(false);
      };

      audio.addEventListener('timeupdate', updateProgress);
      audio.addEventListener('loadedmetadata', handleLoadedMetadata);
      audio.addEventListener('durationchange', updateDurationFromAudio);
      audio.addEventListener('ended', handleEnded);
      audio.addEventListener('pause', handlePause);

      if (audio.readyState >= 1) {
        handleLoadedMetadata();
      }

      return () => {
        audio.removeEventListener('timeupdate', updateProgress);
        audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
        audio.removeEventListener('durationchange', updateDurationFromAudio);
        audio.removeEventListener('ended', handleEnded);
        audio.removeEventListener('pause', handlePause);
      };
    }, [resolvedSrc, duration]);

    const loadBlobFallbackUrl = async (): Promise<string | null> => {
      if (!src || (!src.startsWith('http://') && !src.startsWith('https://'))) return null;
      if (objectUrlRef.current) return objectUrlRef.current;

      const res = await fetch(src);
      if (!res.ok) {
        throw new Error(res.status === 404 || res.status === 410 ? 'Voice note expired' : `HTTP ${res.status}`);
      }
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('text/html')) {
        throw new Error('Voice note link unavailable');
      }
      let blob = await res.blob();
      if (!blob || blob.size === 0) {
        throw new Error('Empty voice note');
      }
      // Normalize generic/video MP4 MIME for broad HTMLAudioElement playback
      if (!blob.type || blob.type === 'application/octet-stream' || blob.type === 'video/mp4') {
        const lowerUrl = src.toLowerCase();
        const inferredMime = lowerUrl.endsWith('.mp4') || lowerUrl.endsWith('.m4a')
          ? 'audio/mp4'
          : lowerUrl.endsWith('.ogg')
            ? 'audio/ogg'
            : lowerUrl.endsWith('.aac')
              ? 'audio/aac'
              : lowerUrl.endsWith('.wav')
                ? 'audio/wav'
                : 'audio/webm';
        blob = new Blob([blob], { type: inferredMime });
      }
      const objUrl = URL.createObjectURL(blob);
      objectUrlRef.current = objUrl;
      setResolvedSrc(objUrl);
      return objUrl;
    };

    const togglePlay = async (e: React.MouseEvent) => {
      e.stopPropagation();
      const audio = audioRef.current;
      if (!audio || isLoadingAudio) return;

      if (isPlaying) {
        audio.pause();
        setIsPlaying(false);
        return;
      }

      setAudioError(null);
      window.dispatchEvent(new CustomEvent('malluchat-audio-play', { detail: playerId }));

      try {
        await audio.play();
        setIsPlaying(true);
      } catch (primaryErr) {
        if (src.startsWith('http://') || src.startsWith('https://')) {
          setIsLoadingAudio(true);
          try {
            const blobUrl = await loadBlobFallbackUrl();
            if (!blobUrl || !audioRef.current) throw primaryErr;
            audioRef.current.src = blobUrl;
            audioRef.current.load();
            await audioRef.current.play();
            setIsPlaying(true);
          } catch (fallbackErr: any) {
            console.error("Audio playback error:", fallbackErr);
            setIsPlaying(false);
            setAudioError(fallbackErr?.message || 'Unable to play audio');
          } finally {
            setIsLoadingAudio(false);
          }
        } else {
          console.error("Audio playback error:", primaryErr);
          setIsPlaying(false);
          setAudioError('Audio format not supported on this device');
        }
      }
    };

    const effectiveDuration = (duration && isFinite(duration) && duration > 0)
      ? duration
      : ((audioRef.current?.duration && isFinite(audioRef.current.duration) && audioRef.current.duration > 0) ? audioRef.current.duration : 0);

    const seekByRatio = (ratio: number) => {
      const audio = audioRef.current;
      if (!audio || effectiveDuration <= 0) return;
      const clamped = Math.min(1, Math.max(0, ratio));
      const newTime = clamped * effectiveDuration;
      try {
        if (isFinite(audio.duration) && audio.duration > 0) {
          audio.currentTime = newTime;
        }
      } catch {
        // Ignore non-seekable streams before full load
      }
      setCurrentTime(newTime);
      setProgress(clamped * 100);
    };

    const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
      e.stopPropagation();
      const rect = e.currentTarget.getBoundingClientRect();
      if (!rect.width) return;
      seekByRatio((e.clientX - rect.left) / rect.width);
    };

    const handleSeekKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (effectiveDuration <= 0) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
        e.preventDefault();
        seekByRatio((currentTime + 2) / effectiveDuration);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        e.preventDefault();
        seekByRatio((currentTime - 2) / effectiveDuration);
      }
    };

    const formatTime = (time: number) => {
      if (isNaN(time) || !isFinite(time) || time < 0) return '0:00';
      const mins = Math.floor(time / 60);
      const secs = Math.floor(time % 60);
      return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    const displayTime = isPlaying || currentTime > 0 ? currentTime : effectiveDuration;

    return (
      <div
        className={`audio-player-wrapper ${isMine ? 'audio-mine' : 'audio-theirs'}`}
        onDoubleClick={(e) => e.stopPropagation()}
      >
        <audio ref={audioRef} src={resolvedSrc} className="hidden-audio" preload="metadata" />
        <button
          type="button"
          className="play-btn"
          onClick={togglePlay}
          aria-label={isPlaying ? 'Pause voice message' : 'Play voice message'}
          disabled={isLoadingAudio}
        >
          {isLoadingAudio ? (
            <Loader2 size={16} className="spin" aria-hidden="true" />
          ) : isPlaying ? (
            <div style={{ width: '10px', height: '10px', background: 'currentColor', borderRadius: '1px' }} aria-hidden="true"></div>
          ) : (
            <div style={{ width: '0', height: '0', borderStyle: 'solid', borderWidth: '6px 0 6px 10px', borderColor: 'transparent transparent transparent currentColor', marginLeft: '2px' }} aria-hidden="true"></div>
          )}
        </button>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '3px' }}>
          <div
            className="audio-progress"
            role="slider"
            tabIndex={0}
            aria-label="Seek voice message"
            aria-valuemin={0}
            aria-valuemax={Math.round(effectiveDuration)}
            aria-valuenow={Math.round(currentTime)}
            onClick={handleSeek}
            onKeyDown={handleSeekKeyDown}
          >
            <div className="audio-progress-bar" style={{ width: `${Math.min(100, Math.max(0, progress))}%`, transition: isPlaying ? 'width 0.1s linear' : 'none' }}></div>
          </div>
          {audioError && (
            <span style={{ fontSize: '0.68rem', color: 'var(--danger)', lineHeight: 1.2 }}>
              {audioError}
            </span>
          )}
        </div>
        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', minWidth: '35px', textAlign: 'right', fontFamily: 'monospace' }}>
          {formatTime(displayTime)}
        </span>
      </div>
    );
  };

  const startPrivateInvite = (targetId: string, targetName: string, inviteType: 'public-invite' | 'room-join') => {
    const localPeerId = myIdRef.current || peerEngine.id;
    clearP2PReconnect();
    if (activePrivatePeerIdRef.current && activePrivatePeerIdRef.current !== targetId) {
      setMessages([]);
    }

    activePrivatePeerIdRef.current = targetId;
    viewModeRef.current = 'private';
    statusRef.current = 'connecting';

    setActivePrivatePeerId(targetId);
    setRemoteUsername(targetName);
    setViewMode('private');
    setStatus('connecting');

    peerEngine.connectToPeer(targetId, {
      senderName: usernameRef.current || username,
      peerId: localPeerId,
      type: inviteType
    });

    sendPrivateMessage({
      id: uuidv4(),
      type: 'public-invite',
      recipientId: targetId
    });

    if (privateConnectionTimeoutRef.current) clearTimeout(privateConnectionTimeoutRef.current);
    privateConnectionTimeoutRef.current = setTimeout(() => {
      if (statusRef.current === 'connecting') {
        clearP2PReconnect();
        peerEngine.disconnectChat();
        alert("The user did not respond to your chat request.");
        statusRef.current = 'disconnected';
        viewModeRef.current = 'public';
        activePrivatePeerIdRef.current = '';
        setStatus('disconnected');
        setViewMode('public');
        setActivePrivatePeerId('');
      }
    }, 25000);
  };

  const goPrivate = (isHost: boolean) => {
    if (!username) return alert("Please enter a username first");
    if (!isHost) {
      const targetId = roomId.trim().toUpperCase();
      if (!targetId) return alert("Enter Room ID to join");
      if (targetId === (myIdRef.current || peerEngine.id)) return alert("You cannot private chat with yourself!");
      startPrivateInvite(targetId, targetId, 'room-join');
      return;
    }
    viewModeRef.current = 'private';
    setViewMode('private');
  };

  const requestPrivateChat = (remoteId: string, remoteName: string) => {
    if (!username) return alert("Please enter a username first");
    if (!remoteId) return alert("This user has an invalid connection ID.");
    if (remoteId === (myIdRef.current || peerEngine.id)) return alert("You cannot private chat with yourself!");

    startPrivateInvite(remoteId, remoteName, 'public-invite');
  };

  const handleSend = () => {
    if (!inputText.trim()) return;

    if (isSpam(inputText)) {
      alert("Anti-Spam active: Links or phone numbers are not allowed.");
      setInputText('');
      return;
    }

    if (!rateLimiter.current.checkLimit()) {
      alert("Slow down! You are sending messages too fast.");
      return;
    }

    const senderId = myIdRef.current || peerEngine.id;
    const msg = {
      id: uuidv4(),
      type: 'text',
      text: inputText,
      timestamp: Date.now(),
      status: 'sent',
      replyToId: replyingTo?.id,
      replyText: replyingTo?.text || "Voice/Image"
    };

    sendPrivateMessage(msg);

    setMessages(prev => {
      const updated = [...prev, { ...msg, senderId, senderName: username }];
      const peerId = activePrivatePeerIdRef.current;
      if (peerId) {
        safeSaveMessages(`malluchat_private_messages_${peerId}`, updated);
      }
      return updated;
    });
    setInputText('');
    setReplyingTo(null);
    const targetPeerId = activePrivatePeerIdRef.current || peerEngine.connection?.peer;
    if (targetPeerId && peerEngine.isPeerConnected(targetPeerId)) {
      peerEngine.sendMessage({ id: uuidv4(), senderId, senderName: username, type: 'typing_stop', timestamp: Date.now() }, targetPeerId);
    }
    sentSound.play().catch(() => { });
    scrollToBottom(true);
  };

  const handleSendPublic = () => {
    if (!publicInput.trim()) return;
    if (isSpam(publicInput)) return alert("Spam blocked.");
    if (!rateLimiter.current.checkLimit()) return alert("Slow down.");

    const msg = {
      id: uuidv4(),
      senderId: myId || myIdRef.current || peerEngine.id || (typeof window !== 'undefined' ? localStorage.getItem('malluchat_stable_peer_id') : '') || '',
      senderName: username,
      type: 'text',
      text: publicInput,
      timestamp: Date.now(),
      replyToId: replyingTo?.id,
      replyText: replyingTo?.text || "Voice/Image"
    };

    setPublicMessages(prev => {
      const updated = [...prev, msg];
      safeSaveMessages('malluchat_public_messages', updated);
      return updated;
    });
    fetch(POST_URL, {
      method: 'POST',
      body: JSON.stringify(msg)
    }).catch(() => { });

    setPublicInput('');
    setReplyingTo(null);
    scrollToBottom(true);
  };

  const handleSendGif = (gifUrl: string, title?: string) => {
    if (!username && viewMode === 'public') {
      setShowLoginModal(true);
      return;
    }
    if (!rateLimiter.current.checkLimit()) return alert("Slow down.");

    const senderId = myIdRef.current || peerEngine.id;
    const msg = {
      id: uuidv4(),
      type: 'gif',
      gifUrl,
      text: title || 'GIF',
      timestamp: Date.now(),
      status: 'sent',
      replyToId: replyingTo?.id,
      replyText: replyingTo?.text || "GIF"
    };

    if (viewMode === 'public') {
      const publicMsg = { ...msg, senderId, senderName: username };
      setPublicMessages(prev => {
        const updated = [...prev, publicMsg];
        safeSaveMessages('malluchat_public_messages', updated);
        return updated;
      });
      fetch(POST_URL, {
        method: 'POST',
        body: JSON.stringify(publicMsg)
      }).catch(() => { });
    } else {
      sendPrivateMessage(msg);
      setMessages(prev => {
        const updated = [...prev, { ...msg, senderId, senderName: username }];
        const peerId = activePrivatePeerIdRef.current;
        if (peerId) {
          safeSaveMessages(`malluchat_private_messages_${peerId}`, updated);
        }
        return updated;
      });
      const targetPeerId = activePrivatePeerIdRef.current || peerEngine.connection?.peer;
      if (targetPeerId && peerEngine.isPeerConnected(targetPeerId)) {
        peerEngine.sendMessage({ id: uuidv4(), senderId, senderName: username, type: 'typing_stop', timestamp: Date.now() }, targetPeerId);
      }
      sentSound.play().catch(() => { });
    }

    setReplyingTo(null);
    scrollToBottom(true);
  };

  const handleSendImage = (imageUrl: string, title?: string, thumbUrl?: string) => {
    const currentViewMode = viewModeRef.current;
    const activeUser = usernameRef.current || username;
    if (!activeUser && currentViewMode === 'public') {
      setShowLoginModal(true);
      return;
    }
    const primaryUrl = imageUrl || thumbUrl;
    const fallbackUrl = thumbUrl || imageUrl;
    if (!primaryUrl) {
      alert("Failed to process image attachment.");
      return;
    }
    if (!rateLimiter.current.checkLimit()) return alert("Slow down.");

    const senderId = myIdRef.current || peerEngine.id;
    const replySnapshot = replyingToRef.current;
    const msg: any = {
      id: uuidv4(),
      type: 'image',
      imageUrl: primaryUrl,
      thumbUrl: fallbackUrl,
      text: title || 'Image',
      timestamp: Date.now(),
      status: 'sent',
      replyToId: replySnapshot?.id,
      replyText: replySnapshot?.text || "Photo"
    };

    if (currentViewMode === 'public') {
      const publicMsg: any = { ...msg, senderId, senderName: activeUser };
      if (
        typeof publicMsg.imageUrl === 'string' &&
        publicMsg.imageUrl.startsWith('https://') &&
        publicMsg.thumbUrl &&
        publicMsg.thumbUrl !== publicMsg.imageUrl &&
        JSON.stringify(publicMsg).length > 3600
      ) {
        delete publicMsg.thumbUrl;
      }

      setPublicMessages(prev => {
        const updated = [...prev, publicMsg];
        safeSaveMessages('malluchat_public_messages', updated);
        return updated;
      });
      fetch(POST_URL, {
        method: 'POST',
        body: JSON.stringify(publicMsg)
      })
        .then((res) => {
          if (!res.ok) {
            console.warn('Public image publish returned HTTP', res.status);
          }
        })
        .catch(() => { });
      sentSound.play().catch(() => { });
    } else {
      sendPrivateMessage(msg);
      setMessages(prev => {
        const updated = [...prev, { ...msg, senderId, senderName: activeUser }];
        const peerId = activePrivatePeerIdRef.current;
        if (peerId) {
          safeSaveMessages(`malluchat_private_messages_${peerId}`, updated);
        }
        return updated;
      });
      const targetPeerId = activePrivatePeerIdRef.current || peerEngine.connection?.peer;
      if (targetPeerId && peerEngine.isPeerConnected(targetPeerId)) {
        peerEngine.sendMessage({ id: uuidv4(), senderId, senderName: activeUser, type: 'typing_stop', timestamp: Date.now() }, targetPeerId);
      }
      sentSound.play().catch(() => { });
    }

    setReplyingTo(null);
    scrollToBottom(true);
  };

  const handleImageFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.currentTarget;
    const file = inputEl.files?.[0];
    inputEl.value = '';
    if (!file || isUploadingImage) return;

    if (!usernameRef.current && viewModeRef.current === 'public') {
      setShowLoginModal(true);
      return;
    }

    setIsUploadingImage(true);
    try {
      const res = await processImageAttachment(file);
      handleSendImage(res.imageUrl, file.name, res.thumbUrl);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to process image attachment. Please try again.");
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleSendAd = () => {
    if (adType === 'custom' && !adText.trim()) return alert('Ad text is required');

    const adMsg = {
      id: uuidv4(),
      senderId: 'system-ad',
      senderName: adSponsor || 'Sponsor',
      type: adType === 'google' ? 'google-ad' : 'ad',
      text: adType === 'google' ? '' : (adLinkUrl ? `<a href="${adLinkUrl}" target="_blank" style="color: var(--primary); text-decoration: underline;">${adText}</a>` : adText),
      adImageUrl: adType === 'google' ? undefined : (adImageUrl || undefined),
      timestamp: Date.now()
    } as any;

    setPublicMessages(prev => {
      const updated = [...prev, adMsg];
      localStorage.setItem('malluchat_public_messages', JSON.stringify(updated));
      return updated;
    });
    fetch(POST_URL, {
      method: 'POST',
      body: JSON.stringify(adMsg)
    }).catch(() => { });

    alert('Ad Broadcasted successfully!');
    window.location.hash = '';
    setAdText('');
    setAdImageUrl('');
    setAdLinkUrl('');
    setAdSponsor('Sponsor');
  };

  const handleAdminLogin = () => {
    // Basic verification logic
    if (adminEmail === 'admin@malluchat.live' && adminPassword === 'Admin@123') {
      setIsAdminAuth(true);
      setShowAdminLogin(false);
      setShowAdminPanel(true);
    } else {
      alert("Invalid admin credentials");
    }
  };

  const handleReaction = (msgId: string) => {
    const senderId = myIdRef.current || peerEngine.id;
    const targetPeerId = activePrivatePeerIdRef.current || peerEngine.connection?.peer;
    if (!targetPeerId) return;
    const reactionMsg = { id: uuidv4(), senderId, senderName: username, type: 'reaction', targetId: msgId, reaction: '❤️', timestamp: Date.now() } as any;
    sendPrivateMessage(reactionMsg);
    setMessages(prev => {
      const updated = prev.map(m => m.id === msgId ? { ...m, reaction: '❤️' } : m);
      safeSaveMessages(`malluchat_private_messages_${targetPeerId}`, updated);
      return updated;
    });
  };

  const initiateCall = async (isVideo: boolean = false) => {
    const remoteId = activePrivatePeerIdRef.current || peerEngine.connection?.peer;
    if (!remoteId) return alert('No active peer connected');

    try {
      // Pre-acquire camera/microphone stream directly in the click event (gesture stack) for iOS Safari support
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: isVideo });
      if (!isVideo) {
        const pTrack = createPlaceholderVideoTrack();
        placeholderVideoTrackRef.current = pTrack;
        stream.addTrack(pTrack);
      }

      peerEngine.localStream = stream;
      safeAttachStream(localVideoRef.current, stream, true);

      setIsCameraOff(!isVideo);
      setRemoteCameraStatus(isVideo);

      setActiveCallingUser({
        id: remoteId,
        name: remoteUsername,
        avatar: '👤',
        isVideo: isVideo
      });

      ringtone.start(true);

      // Auto-cancel call if unanswered after 25 seconds
      if (ringingTimeoutRef.current) clearTimeout(ringingTimeoutRef.current);
      const timeout = setTimeout(() => {
        handleCancelCall();
        alert("Call unanswered.");
      }, 25000);
      setRingingTimeout(timeout);
      ringingTimeoutRef.current = timeout;

      // Send call invite signal to remote peer via fallback relay
      sendPrivateMessage({
        id: uuidv4(),
        type: 'call_invite',
        text: isVideo ? 'video' : 'voice',
        recipientId: remoteId
      });
    } catch (err) {
      alert("Microphone/Camera permission required for calls.");
    }
  };

  const toggleMute = () => {
    if (peerEngine.localStream) {
      const track = peerEngine.localStream.getAudioTracks()[0];
      if (track) {
        track.enabled = !track.enabled;
        setIsMicMuted(!track.enabled);
      }
    }
  };




  const scrollToMessage = (msgId: string) => {
    const element = document.getElementById(`msg-${msgId}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const bubble = element.querySelector('.message-bubble');
      if (bubble) {
        bubble.classList.remove('highlighted');
        // Trigger reflow to restart animation
        void (bubble as HTMLElement).offsetWidth;
        bubble.classList.add('highlighted');
      }
    }
  };


  const hasRemoteVideoFeed = inCall && !!remoteStream && (
    remoteCameraStatus ||
    remoteStream.getVideoTracks().some(t => t.enabled && t.readyState === 'live')
  );

  // ======== RENDERS ======== 
  return (
    <main className="app-layout">



      {/* Paywall Subscription Modal */}
      {showPaywall && activeCallingUser && (
        <div className="paywall-overlay">
          <div className="paywall-card">
            <button
              className="icon-btn"
              style={{ position: 'absolute', top: '15px', right: '15px' }}
              onClick={handleCancelCall}
            >
              <X size={20} />
            </button>
            <div className="paywall-crown">
              <Crown size={36} />
            </div>
            <h3>{paywallTriggerReason === 'filter' ? 'Unlock Gender Filtering' : 'Unlock Match Calling'}</h3>
            <p>
              {paywallTriggerReason === 'filter'
                ? 'Unlock Female & Male gender filters to call exactly who you want.'
                : <>Connect with <span className="paywall-badge-title">{activeCallingUser.name}</span> and other nearby users instantly.</>}
            </p>

            {/* Plans Selection Grid */}
            <div className="plans-grid">
              {[
                { amount: 60, duration: '1 Day', label: '1 Day Pass', type: 'standard', badge: '' },
                { amount: 100, duration: '1 Month', label: 'Monthly Pack', type: 'popular', badge: 'Popular' },
                { amount: 150, duration: '3 Months', label: 'VIP Gold', type: 'vip', badge: '👑 Best Value' }
              ].map((plan) => (
                <div
                  key={plan.amount}
                  className={`plan-card ${plan.type} ${selectedPlan?.amount === plan.amount ? 'active' : ''}`}
                  onClick={() => handleSelectPlan(plan)}
                >
                  {plan.badge && (
                    <div className={`card-badge ${plan.type}-badge`}>
                      {plan.badge}
                    </div>
                  )}
                  <div className="plan-card-duration">{plan.duration}</div>
                  <div className="plan-card-price">₹{plan.amount}</div>
                  <div className="plan-card-label">{plan.label}</div>
                </div>
              ))}
            </div>

            {/* Payment VPA Settings Panel (collapsible developer option) */}
            <div style={{ marginTop: '10px', marginBottom: '10px', textAlign: 'left' }}>
              <button
                onClick={() => setShowPaymentSettings(!showPaymentSettings)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--primary)',
                  fontSize: '0.75rem',
                  textDecoration: 'underline',
                  cursor: 'pointer',
                  padding: 0
                }}
              >
                {showPaymentSettings ? 'Hide Payment Settings' : 'Payment Settings (Change UPI ID)'}
              </button>

              {showPaymentSettings && (
                <div style={{
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '12px',
                  padding: '12px',
                  marginTop: '8px',
                  animation: 'fadeIn 0.2s ease-out'
                }}>
                  <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                    Receiver UPI ID (VPA) for testing:
                  </label>
                  <input
                    type="text"
                    value={targetUpiId}
                    onChange={(e) => setTargetUpiId(e.target.value.trim())}
                    placeholder="Enter UPI ID (e.g. name@okaxis)"
                    style={{
                      width: '100%',
                      background: 'rgba(0,0,0,0.3)',
                      border: '1px solid rgba(255,255,255,0.15)',
                      borderRadius: '8px',
                      padding: '8px',
                      fontSize: '0.8rem',
                      color: 'var(--text-main)',
                      outline: 'none'
                    }}
                  />
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                    Change this to your own personal UPI VPA (e.g. `yourname@paytm`) to verify the links and QR codes work.
                  </div>
                </div>
              )}
            </div>

            {selectedPlan && (
              <div className="payment-details-panel">
                <div style={{ fontSize: '0.9rem', color: 'var(--text-main)', marginBottom: '4px', fontWeight: 700 }}>
                  Step 1: Scan the QR Code to Pay
                </div>
                <div style={{ fontSize: '0.8rem', color: '#fbbf24', marginBottom: '14px', fontWeight: 600 }}>
                  ⚠️ Pay exactly ₹{selectedPlan.amount} (Transaction will show ₹{selectedPlan.amount})
                </div>

                {/* Collapsible QR Code Section */}
                <div className="qr-collapse-container">
                  <button
                    className="qr-collapse-header"
                    onClick={() => setShowQrCode(!showQrCode)}
                    style={{ display: 'flex', width: '100%', alignItems: 'center', justifyContent: 'space-between' }}
                  >
                    <span>{showQrCode ? 'Hide QR Code' : 'Scan QR (Pay from another device)'}</span>
                    <span>{showQrCode ? '▲' : '▼'}</span>
                  </button>
                  {showQrCode && (
                    <div className="qr-collapse-body">
                      <div className="qr-code-box">
                        <img
                          src={`https://api.qrserver.com/v1/create-qr-code/?size=350x350&data=${encodeURIComponent(
                            `upi://pay?pa=${targetUpiId}&pn=MalluChat&mc=5734&tr=${currentTxnId}&am=${selectedPlan.amount}&cu=INR&tn=MalluChat%20Plan%20${selectedPlan.label}`
                          )}`}
                          alt="UPI QR Code"
                          className="qr-code-img"
                        />
                      </div>
                      <button
                        className="qr-download-btn"
                        onClick={() => downloadUpiQrCode(selectedPlan.amount, selectedPlan.label, currentTxnId)}
                      >
                        <Download size={14} /> Download QR Code
                      </button>
                    </div>
                  )}
                </div>

                {/* Copy UPI VPA Option */}
                <div style={{ width: '100%', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '12px' }}>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '6px', textAlign: 'left', fontWeight: 600 }}>
                    Or manually transfer to UPI ID:
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '100%' }}>
                    <div style={{
                      flex: 1,
                      background: 'rgba(0, 0, 0, 0.4)',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                      borderRadius: '8px',
                      padding: '8px 12px',
                      fontSize: '0.8rem',
                      fontFamily: 'monospace',
                      color: 'var(--text-main)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap'
                    }}>
                      {targetUpiId}
                    </div>
                    <button
                      onClick={handleCopyUpi}
                      style={{
                        background: copiedUpi ? 'var(--primary)' : 'rgba(255, 255, 255, 0.1)',
                        border: '1px solid rgba(255, 255, 255, 0.2)',
                        borderRadius: '8px',
                        color: copiedUpi ? 'black' : 'var(--text-main)',
                        padding: '8px 16px',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        transition: 'all 0.2s',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      <Copy size={14} /> {copiedUpi ? 'Copied!' : 'Copy ID'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {selectedPlan && (
              <div className="verification-section">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <h4 style={{ margin: 0 }}>Step 2: Upload Payment Screenshot</h4>
                  {verificationAttempts > 0 && (
                    <span
                      className={`attempts-counter-pill ${verificationAttempts >= 3 ? 'exhausted' : 'warning'}`}
                    >
                      Attempts: {Math.min(verificationAttempts, 3)}/3
                    </span>
                  )}
                </div>

                {verificationAttempts >= 3 ? (
                  /* 3rd Attempt Reached: Submission permanently blocked + mailing option */
                  <div className="verification-locked-card">
                    <div className="verification-locked-header">
                      <AlertTriangle size={24} className="locked-icon" />
                      <div>
                        <div className="locked-title">Payment Verification Blocked</div>
                        <div className="locked-subtitle">Maximum 3 of 3 attempts used</div>
                      </div>
                    </div>

                    <div className="locked-message">
                      Your payment is <strong>not verified</strong> because of a suspected fake payment or the Transaction ID (UTR) is not clearly visible in the submitted screenshots. <strong>Screenshot submissions are now blocked.</strong>
                    </div>

                    {/* Prominent Mailing Option */}
                    <div className="support-mailing-box">
                      <div className="mailing-header">
                        <Mail size={18} style={{ color: 'var(--primary)' }} />
                        <span className="mailing-title">Resolve Payment Issue via Email</span>
                      </div>
                      <p className="mailing-desc">
                        Since automated verification failed 3 times, please send your original payment receipt screenshot to our official support team for manual verification:
                      </p>

                      <div className="email-display-row">
                        <span className="email-address">teamtwingle@gmail.com</span>
                        <button
                          type="button"
                          className="copy-email-btn"
                          onClick={handleCopySupportEmail}
                          title="Copy Email Address"
                        >
                          {copiedSupportEmail ? <Check size={14} /> : <Copy size={14} />}
                          <span>{copiedSupportEmail ? 'Copied' : 'Copy Email'}</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        className="open-mail-btn"
                        onClick={handleOpenSupportMail}
                      >
                        <Mail size={16} />
                        <span>Send Verification Email to Support</span>
                      </button>

                      <div className="mailing-note">
                        💡 <strong>Tip:</strong> In your email, please attach the full uncropped screenshot from your UPI app showing the 12-digit UTR and include your Ref ID: <code style={{ color: 'var(--primary)', fontWeight: 'bold' }}>{currentTxnId || 'MC' + Date.now()}</code>.
                      </div>
                    </div>

                    <div style={{ marginTop: '12px', textAlign: 'center' }}>
                      <a
                        href="/payment-help/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="payment-help-link-block"
                      >
                        <HelpCircle size={15} />
                        <span>Visit Payment Help &amp; Token Redemption Page</span>
                      </a>
                    </div>
                  </div>
                ) : (
                  /* Attempts < 3: Upload zone and submit button */
                  <>
                    {verificationError && (
                      <div className="verification-error-alert">
                        <AlertTriangle size={20} style={{ flexShrink: 0, marginTop: '2px', color: '#f87171' }} />
                        <div>
                          <div style={{ fontWeight: 700, color: '#f87171', marginBottom: '4px' }}>
                            Verification Failed (Attempt {verificationAttempts} of 3)
                          </div>
                          <div style={{ fontSize: '0.82rem', color: '#fca5a5', lineHeight: 1.45 }}>
                            {verificationError}
                          </div>
                          <div style={{ fontSize: '0.78rem', color: '#fbbf24', marginTop: '6px', fontWeight: 600 }}>
                            ⚠️ {3 - verificationAttempts} chance{3 - verificationAttempts === 1 ? '' : 's'} remaining. Make sure the 12-digit UTR / Transaction ID is fully visible.
                          </div>
                        </div>
                      </div>
                    )}

                    {!paymentScreenshot ? (
                      <label className="upload-zone">
                        <input
                          type="file"
                          accept="image/*"
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              setScreenshotFileName(file.name);
                              const reader = new FileReader();
                              reader.onload = (event) => {
                                setPaymentScreenshot(event.target?.result as string);
                              };
                              reader.readAsDataURL(file);
                            }
                          }}
                        />
                        <Upload className="upload-icon" size={24} />
                        <div className="upload-zone-text">Click to upload or drag screenshot here</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                          Upload clear screenshot showing the UPI Transaction ID / UTR
                        </div>
                      </label>
                    ) : (
                      <div className="screenshot-preview-container">
                        <img src={paymentScreenshot} alt="Payment screenshot preview" className="screenshot-preview" />
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '8px', wordBreak: 'break-all' }}>
                          {screenshotFileName}
                        </div>
                        <button
                          className="remove-screenshot-btn"
                          disabled={isVerifyingPayment}
                          onClick={() => {
                            setPaymentScreenshot(null);
                            setScreenshotFileName('');
                            setVerificationSubmitted(false);
                          }}
                        >
                          Remove
                        </button>
                      </div>
                    )}

                    <button
                      className="submit-verify-btn"
                      disabled={!paymentScreenshot || isVerifyingPayment}
                      onClick={handleVerifyPayment}
                      style={{
                        background: paymentScreenshot && !isVerifyingPayment ? 'var(--primary)' : 'rgba(255,255,255,0.05)',
                        color: paymentScreenshot && !isVerifyingPayment ? 'black' : 'var(--text-muted)'
                      }}
                    >
                      {isVerifyingPayment ? (
                        <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                          <Loader2 size={16} className="spin-animation" />
                          Verifying transaction with UPI gateway...
                        </span>
                      ) : (
                        'Submit Payment Verification'
                      )}
                    </button>

                    {isVerifyingPayment && (
                      <div className="payment-warning-alert" style={{ background: 'rgba(59, 130, 246, 0.08)', borderColor: 'rgba(59, 130, 246, 0.25)', color: '#93c5fd' }}>
                        <Loader2 size={18} className="spin-animation" style={{ flexShrink: 0, marginTop: '2px' }} />
                        <span>Verifying transaction with UPI gateway, please wait...</span>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* Payment Issues & Customer Support Button (Subtle melted green glass design) */}
            <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px solid rgba(255, 255, 255, 0.06)', textAlign: 'center', width: '100%' }}>
              <a
                href="/payment-help/"
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  color: 'var(--primary, #4ade80)',
                  fontSize: '0.8rem',
                  fontWeight: 500,
                  textDecoration: 'none',
                  padding: '8px 14px',
                  borderRadius: '10px',
                  background: 'rgba(74, 222, 128, 0.06)',
                  backdropFilter: 'blur(8px)',
                  WebkitBackdropFilter: 'blur(8px)',
                  border: '1px solid rgba(74, 222, 128, 0.18)',
                  transition: 'all 0.25s ease',
                  cursor: 'pointer',
                  width: '100%',
                  boxSizing: 'border-box'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'rgba(74, 222, 128, 0.12)';
                  e.currentTarget.style.borderColor = 'rgba(74, 222, 128, 0.35)';
                  e.currentTarget.style.boxShadow = '0 0 12px rgba(74, 222, 128, 0.15)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'rgba(74, 222, 128, 0.06)';
                  e.currentTarget.style.borderColor = 'rgba(74, 222, 128, 0.18)';
                  e.currentTarget.style.boxShadow = 'none';
                }}
              >
                <HelpCircle size={14} style={{ opacity: 0.85 }} />
                <span>Payment Issues? Click here for Help &amp; Support</span>
              </a>
            </div>
          </div>
        </div>
      )}
      {/* Left Sidebar (Desktop/Tablet) */}
      <div className="sidebar-left glass">
        <div className="sidebar-header">
          <MalluLogo size={36} />
          <h2>MalluChat</h2>
        </div>

        <nav className="desktop-nav">
          <div className={`nav-item-desktop ${viewMode === 'public' ? 'active' : ''}`} onClick={() => setViewMode('public')}>
            <Users size={20} />
            World Chat
          </div>
          <div className={`nav-item-desktop ${viewMode === 'random' ? 'active' : ''}`} onClick={() => {
            if (!username) {
              setShowLoginModal(true);
              return;
            }
            setViewMode('random');
          }}>
            <PhoneCall size={20} className={viewMode === 'random' ? '' : 'calling-icon-anim'} />
            Nearby Users
          </div>
          <div className={`nav-item-desktop ${viewMode === 'private' ? 'active' : ''}`} onClick={() => {
            if (!username && viewMode === 'public') {
              setShowLoginModal(true);
              return;
            }
            setViewMode('private');
          }}>
            <Lock size={20} />
            Private Space
          </div>
          <div
            className={`nav-item-desktop ${showRequestsModal ? 'active' : ''}`}
            onClick={() => setShowRequestsModal(true)}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <UserPlus size={20} />
              <span>Chat Requests</span>
            </div>
            {incomingRequests.length > 0 && (
              <span className="requests-badge-pill">{incomingRequests.length}</span>
            )}
          </div>
        </nav>

        <div className="sidebar-footer">
          <div className="header-status" style={{ padding: '0 1rem' }}>
            <span className="status-dot"></span>
            {viewMode === 'public'
              ? `${liveUsers} Online right now`
              : (status === 'connected' ? 'Secure Connect' : 'Waiting...')}
          </div>
        </div>
      </div>

      <div className="chat-main-container">

        {/* Login Modal */}
        {showLoginModal && (
          <div className="call-overlay" style={{ zIndex: 2000 }}>
            <div className="glass" style={{ padding: '2rem', borderRadius: '16px', maxWidth: '350px', width: '90%', textAlign: 'center', position: 'relative' }}>
              <button
                className="icon-btn"
                style={{ position: 'absolute', top: '15px', right: '15px' }}
                onClick={() => {
                  setShowLoginModal(false);
                  setLoginError('');
                }}
              >
                <X size={20} />
              </button>
              <h2 style={{ marginBottom: '0.4rem' }}>Join the Chat</h2>
              <p style={{ color: 'var(--text-muted)', marginBottom: '1.2rem', fontSize: '0.88rem' }}>Choose a display name to start chatting anonymously.</p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem', textAlign: 'left' }}>
                <div>
                  <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '4px', display: 'block' }}>Display Name</label>
                  <input
                    className="input-field"
                    placeholder="Enter your name (e.g. Rahul)..."
                    value={loginName}
                    onChange={e => {
                      setLoginName(e.target.value);
                      if (loginError) setLoginError('');
                    }}
                    maxLength={20}
                    autoFocus
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        const trimmedName = loginName.trim();
                        if (!trimmedName || trimmedName.length < 2) {
                          setLoginError('Please enter a display name (at least 2 letters)');
                          return;
                        }
                        setUsername(trimmedName);
                        try {
                          localStorage.setItem('malluchat_username', trimmedName);
                        } catch (_) {}
                        setShowLoginModal(false);
                        setLoginError('');
                      }
                    }}
                  />
                </div>
              </div>

              {loginError && (
                <div style={{ color: 'var(--danger)', fontSize: '0.8rem', marginTop: '0.6rem', textAlign: 'left' }}>
                  {loginError}
                </div>
              )}

              <button
                className="btn btn-primary"
                style={{ marginTop: '1.2rem', width: '100%' }}
                disabled={!loginName.trim()}
                onClick={() => {
                  const trimmedName = loginName.trim();
                  if (!trimmedName || trimmedName.length < 2) {
                    setLoginError('Please enter a display name (at least 2 letters)');
                    return;
                  }
                  setUsername(trimmedName);
                  try {
                    localStorage.setItem('malluchat_username', trimmedName);
                  } catch (_) {}
                  setShowLoginModal(false);
                  setLoginError('');
                }}
              >
                Start Chatting
              </button>
              <p style={{ marginTop: '1.2rem', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                By continuing, you agree to our <br /><a href="terms" target="_blank" style={{ color: 'var(--primary)', textDecoration: 'none' }}>Terms & Conditions</a> and <a href="privacy" target="_blank" style={{ color: 'var(--primary)', textDecoration: 'none' }}>Privacy Policy</a>.
              </p>
            </div>
          </div>
        )}

        {/* Admin Login Modal */}
        {showAdminLogin && !isAdminAuth && (
          <div className="call-overlay" style={{ zIndex: 3000 }}>
            <div className="glass" style={{ padding: '2rem', borderRadius: '16px', maxWidth: '350px', width: '90%', textAlign: 'center', position: 'relative' }}>
              <button
                className="icon-btn"
                style={{ position: 'absolute', top: '15px', right: '15px' }}
                onClick={() => { window.location.hash = ''; setShowAdminLogin(false) }}
              >
                <X size={20} />
              </button>
              <h2 style={{ marginBottom: '1rem', color: 'var(--primary)' }}>Admin Login</h2>
              <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem', fontSize: '0.9rem' }}>Enter credentials to access the broadcast panel.</p>
              <input
                className="input-field"
                type="email"
                placeholder="Admin Email"
                value={adminEmail}
                onChange={e => setAdminEmail(e.target.value)}
                style={{ marginBottom: '10px' }}
              />
              <input
                className="input-field"
                type="password"
                placeholder="Admin Password"
                value={adminPassword}
                onChange={e => setAdminPassword(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') handleAdminLogin();
                }}
              />
              <button
                className="btn btn-primary"
                style={{ marginTop: '1rem', width: '100%' }}
                onClick={handleAdminLogin}
              >
                Secure Login
              </button>
            </div>
          </div>
        )}

        {/* Admin Panel Modal */}
        {showAdminPanel && (
          <div className="call-overlay" style={{ zIndex: 3000 }}>
            <div className="glass" style={{ padding: '2rem', borderRadius: '16px', maxWidth: '400px', width: '90%', textAlign: 'left', position: 'relative' }}>
              <button
                className="icon-btn"
                style={{ position: 'absolute', top: '15px', right: '15px' }}
                onClick={() => { window.location.hash = ''; setShowAdminPanel(false) }}
              >
                <X size={20} />
              </button>
              <h2 style={{ marginBottom: '0.5rem', color: 'var(--primary)' }}>Admin Control Panel</h2>
              <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem', fontSize: '0.9rem' }}>Send a sponsored broadcast ad or Google Ad directly into the chat stream.</p>

              <div style={{ marginBottom: '1rem', display: 'flex', gap: '10px' }}>
                <button
                  className={`btn ${adType === 'custom' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ flex: 1, margin: 0, padding: '0.5rem' }}
                  onClick={() => setAdType('custom')}
                >Custom</button>
                <button
                  className={`btn ${adType === 'google' ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ flex: 1, margin: 0, padding: '0.5rem' }}
                  onClick={() => setAdType('google')}
                >Google AdSense</button>
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', marginBottom: '4px', fontSize: '0.85rem', color: 'var(--text-muted)' }}>Sponsor Name</label>
                <input className="input-field" value={adSponsor} onChange={e => setAdSponsor(e.target.value)} placeholder="e.g. System, Admin, Surfshark" />
              </div>

              {adType === 'custom' ? (
                <>
                  <div style={{ marginBottom: '1rem' }}>
                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '0.85rem', color: 'var(--text-muted)' }}>Ad Text (HTML supported)</label>
                    <textarea className="input-field" value={adText} onChange={e => setAdText(e.target.value)} placeholder="Wait! Secure your internet connection..." style={{ minHeight: '80px', resize: 'vertical' }} />
                  </div>

                  <div style={{ marginBottom: '1rem' }}>
                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '0.85rem', color: 'var(--text-muted)' }}>Hyperlink URL</label>
                    <input className="input-field" value={adLinkUrl} onChange={e => setAdLinkUrl(e.target.value)} placeholder="https://..." />
                  </div>

                  <div style={{ marginBottom: '1rem' }}>
                    <label style={{ display: 'block', marginBottom: '4px', fontSize: '0.85rem', color: 'var(--text-muted)' }}>Image URL (Optional)</label>
                    <div style={{ display: 'flex', gap: '5px' }}>
                      <input className="input-field" value={adImageUrl} onChange={e => setAdImageUrl(e.target.value)} placeholder="https://..." />
                      <label className="icon-btn" style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, padding: '0 10px', background: 'rgba(255,255,255,0.1)' }}>
                        Upload
                        <input type="file" style={{ display: 'none' }} accept="image/*" onChange={async (e) => {
                          const inputEl = e.currentTarget;
                          const file = inputEl.files?.[0];
                          inputEl.value = '';
                          if (file) {
                            setAdImageUrl('Uploading...');
                            try {
                              const url = await uploadOrCompressImage(file);
                              setAdImageUrl(url);
                            } catch {
                              alert('Failed to upload ad image.');
                              setAdImageUrl('');
                            }
                          }
                        }} />
                      </label>
                    </div>
                  </div>
                </>
              ) : (
                <div style={{ marginBottom: '1rem', padding: '15px', background: 'rgba(255,255,255,0.05)', borderRadius: '8px', border: '1px solid var(--panel-border)' }}>
                  <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                    Google AdSense will be injected as a native-looking message. Make sure your AdSense account is active for <strong>ca-pub-8351044334296545</strong>.
                  </p>
                </div>
              )}

              <button className="btn btn-primary" style={{ width: '100%' }} onClick={handleSendAd}>
                Broadcast {adType === 'google' ? 'Google Ad' : 'Ad'} to General Chat
              </button>
            </div>
          </div>
        )}

        {/* Floating Multi-Request Notification Toast (When Modal is not open) */}
        {incomingRequests.length > 0 && !showRequestsModal && (
          <div className="floating-requests-banner">
            {incomingRequests.length === 1 ? (
              <>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{ padding: '6px', background: 'rgba(74, 222, 128, 0.15)', color: 'var(--primary)', borderRadius: '50%', display: 'flex' }}>
                      <LinkIcon size={18} />
                    </div>
                    <div>
                      <h4 style={{ margin: 0, fontSize: '0.98rem', color: 'var(--text-main)', fontWeight: 700 }}>Chat Request</h4>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>1-on-1 Private Chat</div>
                    </div>
                  </div>
                  <button
                    className="icon-btn"
                    onClick={() => handleDeclineRequest(incomingRequests[0])}
                    title="Dismiss"
                    style={{ width: '28px', height: '28px' }}
                  >
                    <X size={15} />
                  </button>
                </div>
                <p style={{ margin: '0 0 1rem 0', color: 'var(--text-main)', fontSize: '0.88rem', lineHeight: '1.4' }}>
                  <strong style={{ color: 'var(--username-color)' }}>{incomingRequests[0].senderName}</strong> wants to connect with you securely.
                </p>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    className="btn btn-secondary"
                    style={{ flex: 1, margin: 0, padding: '0.55rem', fontSize: '0.85rem', borderRadius: '10px' }}
                    onClick={() => handleDeclineRequest(incomingRequests[0])}
                  >
                    Decline
                  </button>
                  <button
                    className="btn btn-primary"
                    style={{ flex: 1.2, margin: 0, padding: '0.55rem', fontSize: '0.85rem', borderRadius: '10px' }}
                    onClick={() => handleAcceptRequest(incomingRequests[0])}
                  >
                    Accept
                  </button>
                </div>
              </>
            ) : (
              <>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span className="requests-badge-pill">{incomingRequests.length}</span>
                    <h4 style={{ margin: 0, fontSize: '0.98rem', color: 'var(--text-main)', fontWeight: 700 }}>Private Requests</h4>
                  </div>
                  <button
                    className="icon-btn"
                    onClick={() => setShowRequestsModal(true)}
                    title="Expand"
                    style={{ width: '28px', height: '28px' }}
                  >
                    <UserPlus size={16} />
                  </button>
                </div>
                <p style={{ margin: '0 0 1rem 0', color: 'var(--text-main)', fontSize: '0.88rem', lineHeight: '1.4' }}>
                  Latest from <strong style={{ color: 'var(--username-color)' }}>{incomingRequests[0].senderName}</strong> and {incomingRequests.length - 1} other{incomingRequests.length > 2 ? 's' : ''}.
                </p>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    className="btn btn-secondary"
                    style={{ flex: 1, margin: 0, padding: '0.55rem', fontSize: '0.82rem', borderRadius: '10px' }}
                    onClick={handleDeclineAllRequests}
                  >
                    Decline All
                  </button>
                  <button
                    className="btn btn-primary"
                    style={{ flex: 1.4, margin: 0, padding: '0.55rem', fontSize: '0.82rem', borderRadius: '10px' }}
                    onClick={() => setShowRequestsModal(true)}
                  >
                    Review All ({incomingRequests.length})
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* Dedicated Chat Requests Area Modal */}
        {showRequestsModal && (
          <div className="chat-requests-overlay" onClick={() => setShowRequestsModal(false)}>
            <div className="chat-requests-modal" onClick={(e) => e.stopPropagation()}>
              <div className="chat-requests-header">
                <div className="chat-requests-title-wrap">
                  <div style={{ padding: '8px', background: 'rgba(74, 222, 128, 0.12)', color: 'var(--primary)', borderRadius: '12px', display: 'flex' }}>
                    <UserPlus size={20} />
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <h3 className="chat-requests-title">Chat Requests</h3>
                      {incomingRequests.length > 0 && (
                        <span className="requests-badge-pill">{incomingRequests.length}</span>
                      )}
                    </div>
                    <p className="chat-requests-subtext">Requests for 1-on-1 private rooms</p>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {incomingRequests.length > 1 && (
                    <button
                      className="chat-request-btn-decline"
                      onClick={handleDeclineAllRequests}
                      style={{ fontSize: '0.78rem', padding: '5px 10px' }}
                    >
                      Decline All
                    </button>
                  )}
                  <button
                    className="icon-btn"
                    onClick={() => setShowRequestsModal(false)}
                    title="Close"
                    style={{ width: '32px', height: '32px' }}
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              <div className="chat-requests-body">
                {incomingRequests.length === 0 ? (
                  <div className="chat-requests-empty">
                    <div className="chat-requests-empty-icon">
                      <Inbox size={28} />
                    </div>
                    <h4 style={{ margin: '0 0 6px 0', fontSize: '1rem', color: 'var(--text-main)' }}>No Pending Requests</h4>
                    <p style={{ margin: 0, fontSize: '0.85rem', maxWidth: '280px', lineHeight: 1.4 }}>
                      When users in public chat invite you to private chat, their requests will appear in this area.
                    </p>
                  </div>
                ) : (
                  incomingRequests.map((req) => (
                    <div key={req.senderId} className="chat-request-card">
                      <div className="chat-request-user-info">
                        <div className="chat-request-avatar">
                          {req.senderName ? req.senderName.substring(0, 2).toUpperCase() : 'U'}
                          <span className="chat-request-avatar-dot"></span>
                        </div>
                        <div className="chat-request-details">
                          <div className="chat-request-name">{req.senderName}</div>
                          <div className="chat-request-time">
                            <Clock size={12} />
                            <span>{formatRequestTime(req.timestamp)}</span>
                          </div>
                        </div>
                      </div>
                      <div className="chat-request-actions">
                        <button
                          className="chat-request-btn-decline"
                          onClick={() => handleDeclineRequest(req)}
                          title="Decline Request"
                        >
                          <X size={14} />
                          <span>Decline</span>
                        </button>
                        <button
                          className="chat-request-btn-accept"
                          onClick={() => handleAcceptRequest(req)}
                          title="Accept & Chat"
                        >
                          <Check size={14} />
                          <span>Accept</span>
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* WhatsApp-Style Incoming Call Request UI Overlay */}
        {incomingCallRequest && (
          <div className="whatsapp-call-overlay" style={{ zIndex: 6000 }}>
            <div className="whatsapp-top-bar" style={{ justifyContent: 'center' }}>
              <div className="whatsapp-call-sub" style={{ fontSize: '0.88rem' }}>
                <Lock size={13} style={{ color: '#25d366' }} />
                <span>WhatsApp {incomingCallRequest.isVideo ? 'Video' : 'Voice'} Call</span>
              </div>
            </div>

            <div className="whatsapp-voice-screen">
              <div className="whatsapp-voice-avatar-wrap">
                <div className="whatsapp-ripple-1"></div>
                <div className="whatsapp-ripple-2"></div>
                <div className="whatsapp-ripple-3"></div>
                <div className="whatsapp-voice-avatar">
                  👤
                </div>
              </div>

              <div className="whatsapp-voice-name">{incomingCallRequest.fromName}</div>
              <div className="whatsapp-voice-status">
                Incoming {incomingCallRequest.isVideo ? 'Video' : 'Voice'} Call...
              </div>
              <div className="whatsapp-voice-meta">
                <Lock size={12} />
                <span>End-to-end encrypted</span>
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="whatsapp-dock whatsapp-incoming-dock">
              <button
                className="whatsapp-ctrl-btn end-call"
                onClick={handleRejectCall}
                title="Decline Call"
              >
                <PhoneOff size={24} />
              </button>
              <button
                className="whatsapp-ctrl-btn whatsapp-accept-btn"
                onClick={handleAcceptCall}
                title="Accept Call"
              >
                {incomingCallRequest.isVideo ? <Video size={24} /> : <Phone size={24} />}
              </button>
            </div>
          </div>
        )}

        {/* WhatsApp-Style Calling Interface (Outgoing Ringing & Active Connected) */}
        {(inCall || (activeCallingUser && !showPaywall)) && (
          <div className="whatsapp-call-overlay">
            {/* Top Bar Header */}
            <div className="whatsapp-top-bar">
              <div className="whatsapp-header-info">
                <div className="whatsapp-contact-name">
                  {activeCallingUser?.name || remoteUsername || 'User'}
                </div>
                <div className="whatsapp-call-sub">
                  <Lock size={12} style={{ color: '#25d366' }} />
                  <span>
                    {!inCall
                      ? 'Calling...'
                      : (activeCallingUser?.isVideo || !isCameraOff ? 'WhatsApp Video Call' : 'WhatsApp Voice Call')}
                  </span>
                </div>
                {inCall && (
                  <div className="whatsapp-call-timer">
                    <div className="whatsapp-timer-dot"></div>
                    <span>{formatCallTime(callDuration)}</span>
                  </div>
                )}
                {activeCallingUser?.locationText && (
                  <div style={{ fontSize: '0.78rem', color: '#10b981', display: 'flex', alignItems: 'center', gap: '3px', marginTop: '2px' }}>
                    <MapPin size={12} />
                    <span>{activeCallingUser.locationText} • {activeCallingUser.calculatedDistance} km from {userLocationText}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Video Call Mode vs Voice Call Mode */}
            {(activeCallingUser?.isVideo || !isCameraOff) ? (
              /* ================= VIDEO CALL LAYOUT ================= */
              <div className="whatsapp-video-stage">
                {/* Main Fullscreen Video Feed */}
                {!isSwappedVideo ? (
                  /* Primary: Remote feed (or self preview if outgoing) */
                  hasRemoteVideoFeed ? (
                    <video
                      ref={(el) => {
                        remoteVideoRef.current = el;
                        safeAttachStream(el, remoteStream, true);
                      }}
                      autoPlay
                      playsInline
                      muted
                      className="whatsapp-full-video"
                    />
                  ) : !inCall && peerEngine.localStream && !isCameraOff ? (
                    /* Outgoing video preview filling background while ringing */
                    <video
                      ref={(el) => {
                        safeAttachStream(el, peerEngine.localStream, true);
                      }}
                      autoPlay
                      playsInline
                      muted
                      className="whatsapp-full-video"
                      style={{ transform: 'scaleX(-1)' }}
                    />
                  ) : (
                    /* Video Off / Connecting Placeholder */
                    <div className="whatsapp-video-off-placeholder">
                      <div className="whatsapp-avatar-large">
                        {activeCallingUser?.avatar || '👤'}
                      </div>
                      <h2 style={{ color: 'white', margin: 0, fontSize: '1.4rem' }}>
                        {activeCallingUser?.name || remoteUsername || 'User'}
                      </h2>
                      <p style={{ color: '#8696a0', margin: 0, fontSize: '0.9rem' }}>
                        {!inCall ? 'Ringing...' : (remoteCameraStatus ? 'Connecting video feed...' : 'Camera is turned off')}
                      </p>
                    </div>
                  )
                ) : (
                  /* Swapped: Local feed is Fullscreen */
                  peerEngine.localStream && !isCameraOff ? (
                    <video
                      ref={(el) => {
                        localVideoRef.current = el;
                        safeAttachStream(el, peerEngine.localStream, true);
                      }}
                      autoPlay
                      playsInline
                      muted
                      className="whatsapp-full-video"
                      style={{ transform: 'scaleX(-1)' }}
                    />
                  ) : (
                    <div className="whatsapp-video-off-placeholder">
                      <div className="whatsapp-avatar-large">👤</div>
                      <p style={{ color: '#8696a0' }}>Your camera is off</p>
                    </div>
                  )
                )}

                {/* Floating PiP (Picture-in-Picture) Window - Tap to Swap */}
                <div
                  className="whatsapp-pip-card"
                  onClick={() => setIsSwappedVideo(prev => !prev)}
                  title="Tap to switch camera view"
                >
                  {!isSwappedVideo ? (
                    /* PiP shows Local Camera */
                    !isCameraOff && peerEngine.localStream ? (
                      <video
                        ref={(el) => {
                          localVideoRef.current = el;
                          safeAttachStream(el, peerEngine.localStream, true);
                        }}
                        autoPlay
                        playsInline
                        muted
                        className="whatsapp-pip-video"
                      />
                    ) : (
                      <div className="whatsapp-pip-off">
                        <VideoOff size={20} />
                        <span>Camera Off</span>
                      </div>
                    )
                  ) : (
                    /* PiP shows Remote Camera */
                    hasRemoteVideoFeed ? (
                      <video
                        ref={(el) => {
                          remoteVideoRef.current = el;
                          safeAttachStream(el, remoteStream, true);
                        }}
                        autoPlay
                        playsInline
                        muted
                        className="whatsapp-pip-video"
                        style={{ transform: 'none' }}
                      />
                    ) : (
                      <div className="whatsapp-pip-off">
                        <span style={{ fontSize: '1.4rem' }}>{activeCallingUser?.avatar || '👤'}</span>
                        <span style={{ fontSize: '0.65rem' }}>Camera Off</span>
                      </div>
                    )
                  )}
                  <div className="whatsapp-pip-badge">Swap</div>
                </div>

                {/* Video Bottom Floating Controls Dock */}
                <div className="whatsapp-dock">
                  <button
                    className="whatsapp-ctrl-btn"
                    onClick={handleSwitchCamera}
                    title="Switch Camera (Front/Back)"
                  >
                    <SwitchCamera size={22} />
                  </button>
                  <button
                    className={`whatsapp-ctrl-btn ${isCameraOff ? 'off' : ''}`}
                    onClick={isCameraOff ? handleTurnCameraOn : handleTurnCameraOff}
                    title="Toggle Video"
                  >
                    {isCameraOff ? <VideoOff size={22} /> : <Video size={22} />}
                  </button>
                  <button
                    className={`whatsapp-ctrl-btn ${isMicMuted ? 'off' : ''}`}
                    onClick={toggleMute}
                    title="Mute Microphone"
                  >
                    {isMicMuted ? <MicOff size={22} /> : <Mic size={22} />}
                  </button>
                  <button
                    className={`whatsapp-ctrl-btn ${isSpeakerMuted ? 'off' : ''}`}
                    onClick={toggleSpeaker}
                    title="Mute Speaker Audio"
                  >
                    {isSpeakerMuted ? <VolumeX size={22} /> : <Volume2 size={22} />}
                  </button>
                  {viewMode === 'random' && inCall && (
                    <button
                      className="whatsapp-ctrl-btn"
                      style={{ background: '#f59e0b', color: '#000' }}
                      onClick={handleSkipCall}
                      title="Skip to Next Match"
                    >
                      <Shuffle size={22} />
                    </button>
                  )}
                  <button
                    className="whatsapp-ctrl-btn end-call"
                    onClick={inCall ? () => handleEndCall() : handleCancelCall}
                    title="End Call"
                  >
                    <PhoneOff size={24} />
                  </button>
                </div>
              </div>
            ) : (
              /* ================= VOICE CALL LAYOUT ================= */
              <div className="whatsapp-voice-screen">
                <div className="whatsapp-voice-avatar-wrap">
                  <div className="whatsapp-ripple-1"></div>
                  <div className="whatsapp-ripple-2"></div>
                  <div className="whatsapp-ripple-3"></div>
                  <div className="whatsapp-voice-avatar">
                    {activeCallingUser?.avatar || '👤'}
                  </div>
                </div>

                <div className="whatsapp-voice-name">
                  {activeCallingUser?.name || remoteUsername || 'User'}
                </div>
                <div className="whatsapp-voice-status">
                  {!inCall ? 'Calling...' : 'Voice Call Active'}
                </div>
                <div className="whatsapp-voice-meta">
                  <Lock size={12} />
                  <span>End-to-end encrypted</span>
                </div>
                {activeCallingUser?.locationText && (
                  <div style={{ fontSize: '0.8rem', color: '#10b981', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '6px' }}>
                    <MapPin size={12} />
                    <span>{activeCallingUser.locationText} • {activeCallingUser.calculatedDistance} km from {userLocationText}</span>
                  </div>
                )}

                {/* Voice Bottom Floating Controls Dock */}
                <div className="whatsapp-dock">
                  <button
                    className={`whatsapp-ctrl-btn ${isSpeakerMuted ? 'off' : ''}`}
                    onClick={toggleSpeaker}
                    title="Speaker Audio"
                  >
                    {isSpeakerMuted ? <VolumeX size={22} /> : <Volume2 size={22} />}
                  </button>
                  <button
                    className="whatsapp-ctrl-btn"
                    onClick={handleTurnCameraOn}
                    title="Switch to Video Call"
                  >
                    <Video size={22} />
                  </button>
                  <button
                    className={`whatsapp-ctrl-btn ${isMicMuted ? 'off' : ''}`}
                    onClick={toggleMute}
                    title="Mute Microphone"
                  >
                    {isMicMuted ? <MicOff size={22} /> : <Mic size={22} />}
                  </button>
                  {viewMode === 'random' && inCall && (
                    <button
                      className="whatsapp-ctrl-btn"
                      style={{ background: '#f59e0b', color: '#000' }}
                      onClick={handleSkipCall}
                      title="Skip to Next Match"
                    >
                      <Shuffle size={22} />
                    </button>
                  )}
                  <button
                    className="whatsapp-ctrl-btn end-call"
                    onClick={inCall ? () => handleEndCall() : handleCancelCall}
                    title="End Call"
                  >
                    <PhoneOff size={24} />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="chat-screen">
          {/* Header */}
          <div className="chat-header">
            <div className="header-user-info">
              <div className="avatar">
                <MalluLogo size={32} />
              </div>
              <div style={{ marginLeft: '6px' }}>
                {viewMode === 'private' ? (
                  <div style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--primary)' }}>
                    {remoteUsername}
                  </div>
                ) : (
                  <div style={{ fontWeight: 600 }}>
                    {viewMode === 'public'
                      ? 'Mallu Public Chat'
                      : 'Nearby Users'}
                  </div>
                )}
                <div className="header-status">
                  <span className="status-dot"></span>
                  {viewMode === 'public'
                    ? `${liveUsers} Online right now`
                    : viewMode === 'random'
                      ? `${demoUsers.filter(p => p.status === 'online').length} nearby active users`
                      : (status === 'connected' ? 'Secure Connect' : 'Waiting for User...')}
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {viewMode !== 'private' && (
                <button
                  className={`requests-header-btn ${incomingRequests.length > 0 ? 'has-requests' : ''}`}
                  onClick={() => setShowRequestsModal(true)}
                  title="Private Chat Requests"
                >
                  <UserPlus size={16} />
                  <span>Requests</span>
                  {incomingRequests.length > 0 && (
                    <span className="requests-badge-pill">{incomingRequests.length}</span>
                  )}
                </button>
              )}
              {viewMode === 'private' && status === 'connected' && (
                <>
                  <button className={`icon-btn ${inCall ? 'active' : ''}`} onClick={() => initiateCall(true)} title="Secure Video Call">
                    <Video size={20} />
                  </button>
                  <button className={`icon-btn ${inCall ? 'active' : ''}`} onClick={() => initiateCall(false)} title="Secure Voice Call">
                    <Phone size={20} />
                  </button>
                </>
              )}
              {viewMode === 'private' && (
                <button className="icon-btn" onClick={() => handleLeavePrivateChat()} title="Leave">
                  <X size={20} />
                </button>
              )}
            </div>
          </div>

          {/* Random Calling View */}
          {viewMode === 'random' && (
            <div className="random-call-container">

              {/* Filters Bar */}
              <div className="match-filters-bar">
                <div className="filter-section">
                  <span className="filter-label">Filter:</span>
                  <div className="filter-options">
                    <button
                      className={`filter-btn ${genderFilter === 'female' ? 'active' : ''}`}
                      onClick={() => handleSelectGenderFilter('female')}
                    >
                      Females {!isPremium && <Crown size={12} style={{ display: 'inline', marginLeft: '4px', color: '#fbbf24', verticalAlign: 'middle' }} />}
                    </button>
                    <button
                      className={`filter-btn ${genderFilter === 'male' ? 'active' : ''}`}
                      onClick={() => handleSelectGenderFilter('male')}
                    >
                      Males {!isPremium && <Crown size={12} style={{ display: 'inline', marginLeft: '4px', color: '#fbbf24', verticalAlign: 'middle' }} />}
                    </button>
                    <button
                      className={`filter-btn ${genderFilter === 'all' ? 'active' : ''}`}
                      onClick={() => handleSelectGenderFilter('all')}
                    >
                      Both
                    </button>
                  </div>
                </div>

              </div>

              {/* Matches List Grid */}
              <div className="matches-grid">
                {demoUsers
                  .filter(profile => {
                    const matchesGender = genderFilter === 'all' || profile.gender === genderFilter;
                    const isOnline = profile.status === 'online';
                    return matchesGender && isOnline;
                  })
                  .map((profile, idx) => {
                    const locInfo = getProfileLocationAndDistance(profile, userCoords, idx);
                    return {
                      ...profile,
                      locationText: locInfo.locationText,
                      calculatedDistance: locInfo.distance
                    };
                  })
                  .sort((a, b) => a.calculatedDistance - b.calculatedDistance)
                  .map((profile) => {
                    const isOnline = profile.status === 'online';

                    return (
                      <div key={profile.id} className="match-card glass">
                        <div className={`match-avatar-container ${isOnline ? 'online' : ''}`}>
                          <div className="match-avatar">
                            {profile.avatar}
                          </div>
                          <span className="match-status-indicator"></span>
                        </div>

                        <div className="match-info">
                          <div className="match-name-row">
                            <span className="match-name">{profile.name}</span>
                          </div>
                          <div className="match-location">
                            <span>{profile.locationText}</span>
                            <span>•</span>
                            <span className="match-distance">{profile.calculatedDistance} km away</span>
                          </div>
                        </div>

                        <button
                          className={`match-call-btn ${profile.hasVideo ? 'video' : ''}`}
                          onClick={() => handleCallDemoUser(profile, !!profile.hasVideo)}
                          title={`${profile.hasVideo ? 'Video Call' : 'Call'} ${profile.name}`}
                        >
                          {profile.hasVideo ? <Video size={18} /> : <Phone size={18} />}
                        </button>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* Waiting Room State (Private only) */}
          {viewMode === 'private' && status !== 'connected' && (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '2rem' }}>
              <div style={{ padding: '2rem', background: 'rgba(0,0,0,0.2)', borderRadius: '16px', textAlign: 'center', maxWidth: '300px' }}>
                <LinkIcon size={40} color="var(--primary)" style={{ marginBottom: '1rem' }} />
                <h3 style={{ marginBottom: '1rem' }}>{status === 'connecting' ? `Connecting to ${remoteUsername}...` : 'Your Room is Ready'}</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
                  {status === 'connecting' ? 'Waiting for them to accept your request...' : 'Send this exact code to your friend to securely connect.'}
                </p>
                {status === 'connecting' && (
                  <button
                    className="btn btn-secondary"
                    style={{ width: 'auto', padding: '0.6rem 1.2rem', margin: '0 auto' }}
                    onClick={() => {
                      if (privateConnectionTimeoutRef.current) {
                        clearTimeout(privateConnectionTimeoutRef.current);
                        privateConnectionTimeoutRef.current = null;
                      }
                      clearP2PReconnect();
                      peerEngine.disconnectChat();
                      statusRef.current = 'disconnected';
                      activePrivatePeerIdRef.current = '';
                      viewModeRef.current = 'public';
                      setStatus('disconnected');
                      setActivePrivatePeerId('');
                      setViewMode('public');
                    }}
                  >
                    Cancel Request
                  </button>
                )}
                {status !== 'connecting' && (
                  <div className="share-container">
                    <div className="share-link" style={{ fontSize: '1.5rem', fontWeight: 'bold', letterSpacing: '2px' }}>{myId || '...'}</div>
                    <button className="copy-btn" onClick={() => navigator.clipboard.writeText(myId)} style={{ marginTop: '0.5rem' }}>
                      <Copy size={14} style={{ display: 'inline', marginRight: '4px' }} /> Copy Code
                    </button>
                  </div>
                )}

                {status !== 'connecting' && (
                  <div style={{ marginTop: '2rem', width: '100%' }}>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.5rem', textTransform: 'uppercase' }}>Or Join a Friend</div>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <input
                        className="input-field"
                        placeholder="Code (e.g. A48FXY)"
                        value={roomId}
                        onChange={e => setRoomId(e.target.value.toUpperCase())}
                        onKeyDown={e => {
                          if (e.key === 'Enter') {
                            if (!username) { setShowLoginModal(true); return; }
                            if (!roomId.trim()) { alert("Enter code"); return; }
                            goPrivate(false);
                          }
                        }}
                        style={{ padding: '0.6rem', flex: 1 }}
                        maxLength={6}
                      />
                      <button className="btn btn-primary" style={{ padding: '0.6rem 1rem', width: 'auto', margin: 0 }} onClick={() => {
                        if (!username) { setShowLoginModal(true); return; }
                        if (!roomId.trim()) { alert("Enter code"); return; }
                        goPrivate(false);
                      }}>
                        Join
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Chat Messages */}
          {(viewMode === 'public' || status === 'connected') && (
            <div ref={chatContainerRef} className="chat-messages" onScroll={handleChatScroll} style={{ paddingBottom: '10px' }}>
              <div className="system-message">
                {viewMode === 'public'
                  ? 'Welcome to Mallu Public Chat. Anyone can see messages here.'
                  : 'Secure Connection Established. Messages are direct and not stored anywhere.'}
              </div>

              {(viewMode === 'private' ? messages : publicMessages).map((msg, idx) => {
                if (viewMode === 'public' && !isPublicChatMessage(msg)) return null;
                if (msg.type === 'system') {
                  return <div key={idx} className="system-message">{msg.text}</div>;
                }

                const isMine = msg.senderId === myId;
                const isTwingleAd = msg.type === 'twingle-ad';
                return (
                  <motion.div
                    key={msg.id}
                    id={`msg-${msg.id}`}
                    className={`message-wrapper ${isMine ? 'msg-sent' : 'msg-received'} ${isTwingleAd ? 'twingle-ad-wrapper' : ''}`}
                    onDoubleClick={() => viewMode === 'private' && !isMine && !isTwingleAd && handleReaction(msg.id)}
                    style={{ cursor: (!isMine && viewMode === 'private' && !isTwingleAd) ? 'pointer' : 'default' }}
                    drag={isTwingleAd ? false : 'x'}
                    dragConstraints={{ left: 0, right: 0 }}
                    onDragEnd={(_, info) => {
                      if (!isTwingleAd && info.offset.x > 50) {
                        setReplyingTo(msg);
                      }
                    }}
                  >
                    <div className={`message-bubble ${isTwingleAd ? 'twingle-ad-bubble' : ''}`}>
                      {msg.replyToId && (
                        <div className="reply-context" onClick={() => scrollToMessage(msg.replyToId!)} style={{ cursor: 'pointer' }}>
                          <Reply size={12} style={{ marginRight: '4px', display: 'inline' }} />
                          <i>{msg.replyText}</i>
                        </div>
                      )}

                      {msg.type === 'text' && msg.text}
                      {msg.type === 'gif' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxWidth: '280px' }}>
                          <img
                            src={msg.gifUrl}
                            alt={msg.text || 'GIF'}
                            onClick={() => setEnlargedGifUrl(msg.gifUrl || null)}
                            style={{
                              width: '100%',
                              maxHeight: '260px',
                              borderRadius: '12px',
                              objectFit: 'cover',
                              cursor: 'pointer',
                              border: '1px solid rgba(255,255,255,0.1)'
                            }}
                          />
                        </div>
                      )}
                      {msg.type === 'image' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxWidth: '280px' }}>
                          <img
                            src={msg.imageUrl || msg.thumbUrl}
                            alt={msg.text || 'Photo'}
                            loading="lazy"
                            decoding="async"
                            onClick={(e) => {
                              const activeSrc = e.currentTarget.currentSrc || e.currentTarget.src || msg.imageUrl || msg.thumbUrl || null;
                              setEnlargedGifUrl(activeSrc);
                              setEnlargedFallbackUrl(msg.thumbUrl || null);
                            }}
                            onError={(e) => {
                              const target = e.currentTarget;
                              if (msg.thumbUrl && target.src !== msg.thumbUrl) {
                                target.src = msg.thumbUrl;
                              }
                            }}
                            style={{
                              width: '100%',
                              maxHeight: '280px',
                              borderRadius: '12px',
                              objectFit: 'cover',
                              cursor: 'pointer',
                              border: '1px solid rgba(255,255,255,0.1)',
                              background: 'rgba(255,255,255,0.05)'
                            }}
                          />
                        </div>
                      )}
                      {msg.type === 'voice' && (
                        <CustomAudioPlayer src={msg.voiceBlob} isMine={isMine} durationHint={msg.duration} />
                      )}
                      {msg.type === 'ad' && (
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '4px' }}>
                            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px' }}>Sponsored</span>
                            <span style={{ fontSize: '0.7rem', background: 'rgba(255,255,255,0.1)', padding: '2px 6px', borderRadius: '4px' }}>Ad</span>
                          </div>
                          {msg.adImageUrl && (
                            <img src={msg.adImageUrl} alt="Sponsored" style={{ width: '100%', borderRadius: '8px', marginBottom: '8px', objectFit: 'cover' }} />
                          )}
                          <div dangerouslySetInnerHTML={{ __html: msg.text || '' }} style={{ fontSize: '0.95rem' }} />
                        </div>
                      )}

                      {msg.type === 'google-ad' && (
                        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 'min(300px, 70vw)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '4px' }}>
                            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px' }}>Sponsored</span>
                            <span style={{ fontSize: '0.7rem', background: 'rgba(255,255,255,0.1)', padding: '2px 6px', borderRadius: '4px' }}>Google Ad</span>
                          </div>
                          <GoogleAdMessage />
                        </div>
                      )}

                      {msg.type === 'twingle-ad' && (
                        <TwingleChatAdCard />
                      )}

                      {msg.reaction && (
                        <div style={{ position: 'absolute', bottom: '-10px', right: isMine ? 'auto' : '-10px', left: isMine ? '-10px' : 'auto', background: 'var(--panel-bg)', borderRadius: '50%', padding: '2px', fontSize: '12px', border: '1px solid var(--panel-border)' }}>
                          {msg.reaction}
                        </div>
                      )}
                    </div>
                    <div className="message-time">
                      {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      {isTwingleAd && (
                        <span style={{ marginLeft: '4px', opacity: 0.85 }}>
                          • <strong style={{ color: 'var(--primary)' }}>Twingle.online</strong> (Sponsored)
                        </span>
                      )}
                      {!isMine && msg.type !== 'ad' && !isTwingleAd && (
                        <span
                          style={{
                            marginLeft: '4px',
                            cursor: viewMode === 'public' ? 'pointer' : 'default',
                            textDecoration: viewMode === 'public' ? 'underline' : 'none'
                          }}
                          onClick={() => {
                            if (viewMode === 'public') {
                              requestPrivateChat(msg.senderId, msg.senderName);
                            }
                          }}
                        >
                          <span style={{ opacity: 0.6 }}> • </span>
                          <span style={{ fontSize: '0.8rem', fontWeight: 'bold', color: 'var(--username-color)' }}>
                            {msg.senderName}
                          </span>
                          {viewMode === 'public' && <span style={{ fontSize: '0.6rem', marginLeft: '2px', color: 'var(--primary)', fontWeight: 'bold' }}>(Private Chat)</span>}
                        </span>
                      )}
                      {isMine && viewMode === 'private' && (
                        <span className={`msg-status ${msg.status === 'read' ? 'msg-read' : ''}`} style={{ marginLeft: '4px', display: 'inline-flex', alignItems: 'center' }}>
                          {msg.status === 'sent' ? (
                            <Check size={14} opacity={0.6} />
                          ) : msg.status === 'delivered' ? (
                            <CheckCheck size={14} opacity={0.6} />
                          ) : (
                            <CheckCheck size={14} className="msg-read" />
                          )}
                        </span>
                      )}
                    </div>
                  </motion.div>
                )
              })}

              {remoteTyping && viewMode === 'private' && (
                <div className="message-wrapper msg-received" style={{ opacity: 0.9, marginBottom: '8px' }}>
                  <div className="message-bubble" style={{ padding: '0.5rem 1rem', display: 'flex', alignItems: 'center', gap: '6px', background: 'var(--panel-bg)', borderRadius: '16px', border: '1px solid var(--panel-border)' }}>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 'bold' }}>
                      {remoteUsername} is typing
                    </span>
                    <div style={{ display: 'flex', gap: '3px', alignItems: 'center' }}>
                      <span className="status-dot"></span>
                      <span className="status-dot" style={{ animationDelay: '0.2s' }}></span>
                      <span className="status-dot" style={{ animationDelay: '0.4s' }}></span>
                    </div>
                  </div>
                </div>
              )}

              <div ref={viewMode === 'public' ? publicMessagesEndRef : messagesEndRef} />
            </div>
          )}

          {/* Floating Scroll to Bottom button */}
          {showScrollBottomBtn && (viewMode === 'public' || status === 'connected') && (
            <button
              className="scroll-bottom-btn"
              onClick={() => scrollToBottom(true)}
              title="Scroll to bottom"
            >
              <ChevronDown size={20} />
              {unreadCount > 0 && (
                <span className="scroll-unread-badge">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>
          )}

          {/* Chat Input */}
          {(viewMode === 'public' || status === 'connected') && (
            <div className="chat-input-area" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
              {replyingTo && (
                <div className="reply-context" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <span>Replying to: <i>{replyingTo.text || 'Voice Message'}</i></span>
                  <X size={14} style={{ cursor: 'pointer' }} onClick={() => setReplyingTo(null)} />
                </div>
              )}

              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                {isRecording ? (
                  <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--text-main)', fontWeight: 'bold' }}>
                    <button className="icon-btn" onClick={cancelRecording} title="Cancel Recording" style={{ background: 'rgba(239, 68, 68, 0.15)', color: 'var(--danger)', padding: '10px', borderRadius: '50%' }}>
                      <Trash2 size={20} />
                    </button>
                    <span className="pulse-green" style={{ background: 'var(--danger)' }}></span>
                    <span style={{ flex: 1 }}>
                      {Math.floor(recordingTime / 60)}:{(recordingTime % 60).toString().padStart(2, '0')}
                    </span>
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Tap Send to stop</span>
                  </div>
                ) : (
                  <>
                    <input
                      type="text"
                      className="chat-input"
                      placeholder={viewMode === 'public' ? (username ? "Send to public..." : "Tap to join & chat...") : "Type a secure message..."}
                      value={viewMode === 'public' ? publicInput : inputText}
                      onFocus={() => {
                        if (viewMode === 'public' && !username) {
                          setShowLoginModal(true);
                        } else {
                          setTimeout(() => scrollToBottom(true), 300);
                        }
                      }}
                      onChange={e => {
                        if (viewMode === 'public') {
                          setPublicInput(e.target.value);
                        } else {
                          setInputText(e.target.value);
                          handleStartTyping();
                        }
                      }}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          if (!username && viewMode === 'public') {
                            setShowLoginModal(true);
                          } else {
                            if (viewMode === 'public') { handleSendPublic(); } else { handleSend(); }
                          }
                        }
                      }}
                    />
                  </>
                )}

                {!isRecording && (
                  <>
                    <button
                      className="send-btn"
                      onClick={() => {
                        if (viewMode === 'public' && !username) {
                          setShowLoginModal(true);
                          return;
                        }
                        setShowGifPicker(true);
                      }}
                      style={{ background: 'rgba(255,255,255,0.08)', color: 'var(--primary)', border: '1px solid var(--panel-border)' }}
                      title="Send GIF"
                    >
                      <ImageIcon size={20} />
                    </button>

                    <label
                      className="send-btn"
                      onClick={(e) => {
                        if (isUploadingImage || isSendingVoice) {
                          e.preventDefault();
                          return;
                        }
                        if (viewMode === 'public' && !username) {
                          e.preventDefault();
                          setShowLoginModal(true);
                        }
                      }}
                      style={{ background: 'rgba(255,255,255,0.08)', color: 'var(--primary)', border: '1px solid var(--panel-border)', cursor: (isUploadingImage || isSendingVoice) ? 'wait' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: (isUploadingImage || isSendingVoice) ? 0.65 : 1 }}
                      title={isUploadingImage ? "Uploading Photo..." : "Send Image / Photo"}
                      aria-label={isUploadingImage ? "Uploading Photo" : "Send Image or Photo"}
                    >
                      {isUploadingImage ? <Loader2 size={20} className="spin" aria-hidden="true" /> : <Camera size={20} aria-hidden="true" />}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageFileUpload}
                        disabled={isUploadingImage || isSendingVoice}
                        style={{ display: 'none' }}
                      />
                    </label>
                  </>
                )}

                {!isRecording && (viewMode === 'public' ? publicInput : inputText) ? (
                  <button
                    className="send-btn"
                    onClick={() => {
                      if (!username) { setShowLoginModal(true); return; }
                      if (viewMode === 'public') { handleSendPublic(); } else { handleSend(); }
                    }}
                    title="Send Message"
                    aria-label="Send Message"
                  >
                    <Send size={20} aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    className="send-btn"
                    onClick={isRecording ? stopRecordingAndSend : startRecording}
                    disabled={isSendingVoice}
                    style={isRecording ? { background: 'var(--primary)', color: '#000' } : { background: 'var(--panel-bg)', color: 'var(--text-main)', border: '1px solid var(--panel-border)', opacity: isSendingVoice ? 0.65 : 1, cursor: isSendingVoice ? 'wait' : 'pointer' }}
                    title={isSendingVoice ? "Sending Voice Message..." : isRecording ? "Send Voice Message" : "Record Voice Message"}
                    aria-label={isSendingVoice ? "Sending Voice Message" : isRecording ? "Send Voice Message" : "Record Voice Message"}
                  >
                    {isSendingVoice ? <Loader2 size={20} className="spin" aria-hidden="true" /> : isRecording ? <Send size={20} aria-hidden="true" /> : <Mic size={20} aria-hidden="true" />}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Bottom Navigation Bar */}
          <div className="bottom-bar-nav">
            <div className={`nav-item ${viewMode === 'public' ? 'active' : ''}`} onClick={() => setViewMode('public')}>
              <Users size={24} />
              World
            </div>
            <div className={`nav-item ${viewMode === 'random' ? 'active' : ''}`} onClick={() => {
              if (!username) {
                setShowLoginModal(true);
                return;
              }
              setViewMode('random');
            }}>
              <PhoneCall size={24} className={viewMode === 'random' ? '' : 'calling-icon-anim'} />
              Nearby Users
            </div>
            <div className={`nav-item ${viewMode === 'private' ? 'active' : ''}`} onClick={() => {
              if (!username && viewMode === 'public') {
                setShowLoginModal(true);
                return;
              }
              setViewMode('private');
            }}>
              <Lock size={24} />
              Private Space
            </div>
          </div>
        </div>
      </div>

      {/* Right Sidebar (Desktop only) */}
      <div className="sidebar-right glass">
        <div className="sidebar-header">
          <h2 style={{ fontSize: '1.1rem' }}>Room Info</h2>
        </div>
        <div style={{ padding: '1.5rem', color: 'var(--text-muted)' }}>
          <p>You are currently in <strong>{viewMode === 'public' ? 'World Chat' : viewMode === 'random' ? 'Nearby Users' : 'Private Space'}</strong>.</p>

          <div style={{ marginTop: '1.5rem', fontSize: '0.8rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', borderTop: '1px solid var(--panel-border)', paddingTop: '1rem' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 'bold', color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '0.2rem' }}>Popular SEO Topics</div>
            <a href="/mallu-stranger-chat-website" target="_blank" style={{ color: 'var(--text-muted)', textDecoration: 'none' }} onMouseEnter={(e) => e.currentTarget.style.color = 'var(--primary)'} onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}>Mallu Stranger Chat Website</a>
            <a href="/mallu-chatting-website" target="_blank" style={{ color: 'var(--text-muted)', textDecoration: 'none' }} onMouseEnter={(e) => e.currentTarget.style.color = 'var(--primary)'} onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}>Mallu Chatting Website</a>
            <a href="/mallu-random-chatting-website" target="_blank" style={{ color: 'var(--text-muted)', textDecoration: 'none' }} onMouseEnter={(e) => e.currentTarget.style.color = 'var(--primary)'} onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}>Mallu Random Chatting Website</a>
            <a href="/mallu-strangers-chat" target="_blank" style={{ color: 'var(--text-muted)', textDecoration: 'none' }} onMouseEnter={(e) => e.currentTarget.style.color = 'var(--primary)'} onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}>Mallu Strangers Chat</a>
            <a href="/mallu-chat-live" target="_blank" style={{ color: 'var(--text-muted)', textDecoration: 'none' }} onMouseEnter={(e) => e.currentTarget.style.color = 'var(--primary)'} onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}>Mallu Chat Live</a>
            <a href="/malayalam-chatting-website" target="_blank" style={{ color: 'var(--text-muted)', textDecoration: 'none' }} onMouseEnter={(e) => e.currentTarget.style.color = 'var(--primary)'} onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}>Malayalam Chatting Website</a>
            <a href="/mallu-random-video-call" target="_blank" style={{ color: 'var(--text-muted)', textDecoration: 'none' }} onMouseEnter={(e) => e.currentTarget.style.color = 'var(--primary)'} onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}>Mallu Random Video Call</a>
            <a href="/mallu-free-video-call" target="_blank" style={{ color: 'var(--text-muted)', textDecoration: 'none' }} onMouseEnter={(e) => e.currentTarget.style.color = 'var(--primary)'} onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}>Mallu Free Video Call</a>
            <a href="/malayalam-chat-online" target="_blank" style={{ color: 'var(--text-muted)', textDecoration: 'none' }} onMouseEnter={(e) => e.currentTarget.style.color = 'var(--primary)'} onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}>Malayalam Chat Online</a>
            <a href="/mallu-chatting-app" target="_blank" style={{ color: 'var(--text-muted)', textDecoration: 'none' }} onMouseEnter={(e) => e.currentTarget.style.color = 'var(--primary)'} onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}>Mallu Chat App</a>
            <a href="/mallu-telegram-chatting" target="_blank" style={{ color: 'var(--text-muted)', textDecoration: 'none' }} onMouseEnter={(e) => e.currentTarget.style.color = 'var(--primary)'} onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}>Mallu Telegram Chatting</a>
            <a href="/telegram-alternative-group-chat" target="_blank" style={{ color: 'var(--text-muted)', textDecoration: 'none' }} onMouseEnter={(e) => e.currentTarget.style.color = 'var(--primary)'} onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}>Telegram Alternative Chat</a>
          </div>

          <div style={{ marginTop: '1rem', fontSize: '0.8rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', borderTop: '1px solid var(--panel-border)', paddingTop: '1rem' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 'bold', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '0.2rem' }}>Legal & Policies</div>
            <a href="/terms" target="_blank" style={{ color: 'var(--text-muted)', textDecoration: 'none' }} onMouseEnter={(e) => e.currentTarget.style.color = 'var(--primary)'} onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}>Terms & Conditions</a>
            <a href="/privacy" target="_blank" style={{ color: 'var(--text-muted)', textDecoration: 'none' }} onMouseEnter={(e) => e.currentTarget.style.color = 'var(--primary)'} onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}>Privacy Policy</a>
            <a href="/aup" target="_blank" style={{ color: 'var(--text-muted)', textDecoration: 'none' }} onMouseEnter={(e) => e.currentTarget.style.color = 'var(--primary)'} onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}>Acceptable Use Policy</a>
            <a href="/disclaimer" target="_blank" style={{ color: 'var(--text-muted)', textDecoration: 'none' }} onMouseEnter={(e) => e.currentTarget.style.color = 'var(--primary)'} onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}>Disclaimer</a>
            <a href="/payment-help/" target="_blank" style={{ color: 'var(--text-muted)', textDecoration: 'none' }} onMouseEnter={(e) => e.currentTarget.style.color = 'var(--primary)'} onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-muted)'}>Payment Help &amp; Support</a>
          </div>
        </div>
      </div>

      <GifPickerModal
        isOpen={showGifPicker}
        onClose={() => setShowGifPicker(false)}
        onSelectGif={(url, title) => handleSendGif(url, title)}
      />

      {enlargedGifUrl && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 4000,
            background: 'rgba(0,0,0,0.85)',
            backdropFilter: 'blur(10px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}
          onClick={() => {
            setEnlargedGifUrl(null);
            setEnlargedFallbackUrl(null);
          }}
        >
          <div style={{ position: 'relative', maxWidth: '90vw', maxHeight: '90vh' }} onClick={(e) => e.stopPropagation()}>
            <img
              src={enlargedGifUrl}
              alt="Image Preview"
              onError={(e) => {
                const target = e.currentTarget;
                if (enlargedFallbackUrl && target.src !== enlargedFallbackUrl) {
                  target.src = enlargedFallbackUrl;
                }
              }}
              style={{
                width: '100%',
                height: '100%',
                maxHeight: '85vh',
                objectFit: 'contain',
                borderRadius: '16px',
                boxShadow: '0 20px 50px rgba(0,0,0,0.8)'
              }}
            />
            <button
              type="button"
              aria-label="Close preview"
              onClick={() => {
                setEnlargedGifUrl(null);
                setEnlargedFallbackUrl(null);
              }}
              style={{
                position: 'absolute',
                top: '-15px',
                right: '-15px',
                background: 'var(--primary)',
                color: '#000',
                border: 'none',
                borderRadius: '50%',
                width: '36px',
                height: '36px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 'bold',
                boxShadow: '0 4px 12px rgba(0,0,0,0.5)'
              }}
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <audio ref={remoteAudioRef} autoPlay playsInline controls={false} className="hidden-audio" />
    </main>
  );
}
