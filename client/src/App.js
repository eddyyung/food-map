import React, { useState, useEffect } from 'react';
import { GoogleMap, useJsApiLoader, Marker, InfoWindow } from '@react-google-maps/api';
import axios from 'axios';
import { Dice5, Heart, Search, Sparkles, Image as ImageIcon, Clock, Sliders, LogIn, LogOut, Star, AlertTriangle, MessageSquare, ChevronDown, ChevronUp, X, Gift, Utensils, Moon, Sun, Coffee } from 'lucide-react';

// --- Firebase ---
import { signInWithPopup, signOut, onAuthStateChanged } from "firebase/auth";
import { doc, setDoc, getDoc } from "firebase/firestore";
import { auth, googleProvider, db } from './firebase';

const API_KEY = process.env.REACT_APP_GOOGLE_MAPS_API_KEY;
const LIBRARIES = ["geometry"];

// 後端網址設定
const BACKEND_URL = process.env.NODE_ENV === 'production' 
  ? "https://food-map-backend-wuuu.onrender.com" 
  : "http://localhost:5000";

// --- 樣式 ---
const styles = {
  container: { position: 'relative', width: '100%', height: '100vh', overflow: 'hidden', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif', background: '#f0f2f5' },
  sidebarDesktop: { position: 'absolute', top: '24px', left: '24px', bottom: '24px', width: '420px', backgroundColor: 'rgba(255, 255, 255, 0.95)', backdropFilter: 'blur(12px)', borderRadius: '24px', boxShadow: '0 8px 32px rgba(0, 0, 0, 0.08)', zIndex: 10, display: 'flex', flexDirection: 'column', overflow: 'hidden', border: '1px solid rgba(255, 255, 255, 0.4)' },
  mobileHeader: { position: 'absolute', top: '0', left: '0', right: '0', padding: '16px', background: 'linear-gradient(180deg, rgba(255,255,255,1) 0%, rgba(255,255,255,0.9) 80%, rgba(255,255,255,0) 100%)', zIndex: 10, display: 'flex', flexDirection:'column', gap: '12px' },
  mobileDrawer: (isOpen) => ({ position: 'absolute', left: 0, right: 0, bottom: 0, height: isOpen ? '85vh' : '70px', backgroundColor: '#fff', borderRadius: '24px 24px 0 0', boxShadow: '0 -10px 40px rgba(0,0,0,0.1)', zIndex: 20, transition: 'all 0.4s cubic-bezier(0.16, 1, 0.3, 1)', display: 'flex', flexDirection: 'column' }),
  categoryBtn: (active) => ({ padding: '8px 14px', borderRadius: '12px', border: active ? 'none' : '1px solid #f0f0f0', background: active ? 'linear-gradient(135deg, #FF6B6B 0%, #FF8E53 100%)' : '#fff', color: active ? 'white' : '#555', fontSize: '13px', fontWeight: '500', cursor: 'pointer', flexGrow: 1, textAlign: 'center', transition: 'all 0.2s ease', boxShadow: active ? '0 4px 12px rgba(255, 107, 107, 0.3)' : '0 2px 4px rgba(0,0,0,0.03)', transform: active ? 'translateY(-1px)' : 'none' }),
  expandBtn: { padding: '8px 14px', borderRadius: '12px', border: '1px dashed #ccc', background: 'transparent', color: '#888', fontSize: '12px', fontWeight: '500', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px', transition: 'all 0.2s' },
  card: (selected, isHot) => ({ padding: '12px', margin: '0 0 16px 0', borderRadius: '16px', background: 'white', border: selected ? '2px solid #FF6B6B' : '1px solid transparent', cursor: 'pointer', display: 'flex', gap: '16px', alignItems: 'flex-start', transition: 'all 0.3s ease', boxShadow: selected ? '0 8px 20px rgba(255, 107, 107, 0.15)' : '0 2px 8px rgba(0,0,0,0.04)', position: 'relative', overflow: 'hidden', animation: 'slideIn 0.4s ease forwards', transform: selected ? 'translateY(-2px)' : 'none' }),
  searchInput: { border: 'none', background: '#f0f2f5', outline: 'none', flex: 1, fontSize:'15px', padding: '12px', borderRadius: '12px', color: '#333', transition: 'background 0.2s' },
  diceBtn: { width: '100%', padding: '14px', background: 'linear-gradient(135deg, #212529 0%, #343a40 100%)', color: 'white', border: 'none', borderRadius: '16px', fontWeight: '600', fontSize: '16px', letterSpacing: '0.5px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', cursor: 'pointer', animation: 'pulse-glow 3s infinite' },
  toggleBtn: (active) => ({ flex: 1, padding: '10px', borderRadius: '12px', border: active ? 'none' : '1px solid #eee', background: active ? '#E8F5E9' : 'white', color: active ? '#2E7D32' : '#666', fontWeight: '500', fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', transition: 'all 0.2s', boxShadow: active ? 'inset 0 2px 4px rgba(0,0,0,0.05)' : '0 2px 6px rgba(0,0,0,0.05)' }),
  reviewBox: { marginTop: '12px', borderTop: '1px solid #eee', paddingTop: '12px', maxHeight: '200px', overflowY: 'auto', fontSize: '13px' },
  reviewItem: { marginBottom: '12px', paddingBottom: '12px', borderBottom: '1px solid #f9f9f9' },
  
  // --- 扭蛋機 Modal 樣式 ---
  modalOverlay: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(5px)', zIndex: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', animation: 'fade-in-bg 0.3s ease' },
  modalContent: { background: 'white', width: '90%', maxWidth: '360px', borderRadius: '24px', padding: '24px', textAlign: 'center', boxShadow: '0 20px 50px rgba(0,0,0,0.2)', position: 'relative', animation: 'pop-in 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)' },
  gachaGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '20px' },
  gachaOption: { padding: '16px', borderRadius: '16px', border: '1px solid #eee', background: '#f8f9fa', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: '600', transition: 'all 0.2s', color:'#555' }
};

const CATEGORIES = [
  { label: "全部", type: "restaurant", keyword: "" },
  { label: "🔥 熱門", type: "restaurant", keyword: "hot" },
  { label: "✨ 新店", type: "restaurant", keyword: "new_store" },
  { label: "火鍋", type: "restaurant", keyword: "火鍋" },
  { label: "拉麵", type: "restaurant", keyword: "拉麵" },
  { label: "咖啡廳", type: "cafe", keyword: "" },
  { label: "早午餐", type: "restaurant", keyword: "早午餐" },
  { label: "素食", type: "restaurant", keyword: "素食" },
  { label: "宵夜", type: "restaurant", keyword: "宵夜" },
  { label: "燒肉", type: "restaurant", keyword: "燒肉" },
  { label: "居酒屋", type: "restaurant", keyword: "居酒屋" },
  { label: "義式", type: "restaurant", keyword: "義大利麵" },
  { label: "泰式", type: "restaurant", keyword: "泰式料理" },
  { label: "手搖飲", type: "restaurant", keyword: "飲料" },
];

// --- Helpers ---
const timeAgo = (timestamp) => {
  const seconds = Math.floor((new Date() - timestamp * 1000) / 1000);
  let interval = seconds / 31536000; if (interval > 1) return Math.floor(interval) + " 年前";
  interval = seconds / 2592000; if (interval > 1) return Math.floor(interval) + " 個月前";
  interval = seconds / 86400; if (interval > 1) return Math.floor(interval) + " 天前";
  interval = seconds / 3600; if (interval > 1) return Math.floor(interval) + " 小時前";
  return "剛剛";
};

const checkSuspiciousActivity = (reviews) => {
  if (!reviews || reviews.length < 3) return false;
  const now = new Date().getTime() / 1000;
  const recentReviews = reviews.filter(r => (now - r.time) < 14 * 24 * 60 * 60); 
  return recentReviews.length >= 3;
};

const renderPrice = (level) => {
  if (level === undefined) return null;
  const symbols = ['免費', '$', '$$', '$$$', '$$$$'];
  return <span style={{color: '#333', fontWeight:'bold'}}>{symbols[level] || '$'}</span>;
};

// --- PlaceCard ---
const PlaceCard = ({ place, index, selected, isHot, onSelect, isFavorite, onToggleFav }) => {
  const [showPhoto, setShowPhoto] = useState(false);
  useEffect(() => { if (selected) setShowPhoto(true); }, [selected]);
  const photoUrl = place.photos?.[0]?.photo_reference ? `${BACKEND_URL}/api/photo?photo_reference=${place.photos[0].photo_reference}` : null;

  return (
    <div style={styles.card(selected, isHot)} onClick={onSelect}>
      <div style={{width:'100px', height:'100px', flexShrink:0, borderRadius:'12px', overflow:'hidden', background:'#f0f0f0', position:'relative'}}>
        {showPhoto && photoUrl ? (
          <img src={photoUrl} alt={place.name} style={{width:'100%', height:'100%', objectFit:'cover', transition:'transform 0.5s'}} />
        ) : (
          <div style={{width:'100%', height:'100%', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', color:'#ccc'}}><ImageIcon size={24}/></div>
        )}
        {isHot && index < 3 && <div style={{position:'absolute', top:0, left:0, background:'#FFC107', color:'#000', padding:'2px 8px', fontSize:'11px', fontWeight:'bold', borderBottomRightRadius:'8px', boxShadow:'0 2px 4px rgba(0,0,0,0.2)'}}>#{index + 1}</div>}
      </div>
      <div style={{flex:1, display:'flex', flexDirection:'column', gap:'4px'}}>
        <div style={{display:'flex', justifyContent:'space-between', alignItems:'flex-start'}}>
          <strong style={{fontSize:'16px', color:'#1a1a1a', lineHeight:'1.4'}}>{place.name}</strong>
          <button onClick={(e)=>{e.stopPropagation(); onToggleFav(place)}} style={{background:'none', border:'none', cursor:'pointer', padding:'4px', borderRadius:'50%', transition:'background 0.2s'}}>
            <Heart size={20} fill={isFavorite?'#FF6B6B':'rgba(0,0,0,0.1)'} color={isFavorite?'#FF6B6B':'#ccc'} />
          </button>
        </div>
        <div style={{display:'flex', alignItems:'center', gap:'8px', fontSize:'13px'}}>
           <div style={{display:'flex', alignItems:'center', gap:'4px', background:'#FFF8E1', padding:'2px 6px', borderRadius:'4px', color:'#F57F17', fontWeight:'bold'}}><Star size={12} fill="#F57F17"/> {place.rating}</div>
           <span style={{color:'#999'}}>({place.user_ratings_total})</span>
           {renderPrice(place.price_level) && <span style={{color:'#555', fontWeight:'500'}}>• {renderPrice(place.price_level)}</span>}
        </div>
        <div style={{fontSize:'12px', color:'#888', marginTop:'auto', display:'flex', justifyContent:'space-between'}}>
           <span>{place.vicinity?.split(' ')[0]}</span>
           {place.distance && <span style={{background:'#f0f2f5', padding:'2px 6px', borderRadius:'4px', color:'#666'}}>{Math.round(place.distance)}m</span>}
        </div>
        <div style={{fontSize:'12px', marginTop:'4px', color: place.opening_hours?.open_now ? '#2E7D32' : '#C62828', display:'flex', alignItems:'center', gap:'4px', fontWeight:'500'}}>
           <span style={{width:'6px', height:'6px', borderRadius:'50%', background: place.opening_hours?.open_now ? '#2E7D32' : '#C62828'}}></span>
           {place.opening_hours?.open_now ? '營業中' : '休息中'}
        </div>
      </div>
    </div>
  );
};

// --- 扭蛋機組件 (Gacha Modal) ---
const GachaModal = ({ isOpen, onClose, onRoll }) => {
  const [stage, setStage] = useState('select'); // 'select' -> 'animating' -> 'result'
  const [winner, setWinner] = useState(null);

  // 重置狀態
  useEffect(() => {
    if (isOpen) {
      setStage('select');
      setWinner(null);
    }
  }, [isOpen]);

  const handleOptionClick = (type) => {
    setStage('animating');
    setTimeout(() => {
      const result = onRoll(type); // 呼叫外部的抽獎邏輯
      if (result) {
        setWinner(result);
        setStage('result');
      } else {
        setStage('select'); // 失敗重選
      }
    }, 2000); 
  };

  if (!isOpen) return null;

  return (
    <div style={styles.modalOverlay} onClick={(e) => { if(e.target === e.currentTarget) onClose(); }}>
      <div style={styles.modalContent}>
        <button onClick={onClose} style={{position:'absolute', top:'12px', right:'12px', border:'none', background:'transparent', cursor:'pointer', color:'#888'}}><X size={20}/></button>
        
        {stage === 'select' && (
          <>
            <h2 style={{fontSize:'20px', margin:'0 0 10px', color:'#333'}}>你想吃哪一餐？</h2>
            <p style={{fontSize:'13px', color:'#666', margin:0}}>系統將只會挑選「營業中」的店家</p>
            <div style={styles.gachaGrid}>
              <div style={styles.gachaOption} onClick={()=>handleOptionClick('breakfast')}>
                <Coffee size={32} color="#FF9800"/> <span style={{color:'#333'}}>早午餐</span>
              </div>
              <div style={styles.gachaOption} onClick={()=>handleOptionClick('lunch')}>
                <Sun size={32} color="#FFC107"/> <span style={{color:'#333'}}>午晚餐</span>
              </div>
              <div style={styles.gachaOption} onClick={()=>handleOptionClick('dinner')}>
                <Utensils size={32} color="#FF6B6B"/> <span style={{color:'#333'}}>正餐隨意</span>
              </div>
              <div style={styles.gachaOption} onClick={()=>handleOptionClick('latenight')}>
                <Moon size={32} color="#673AB7"/> <span style={{color:'#333'}}>宵夜場</span>
              </div>
            </div>
          </>
        )}

        {stage === 'animating' && (
          <div style={{padding:'40px 0', display:'flex', flexDirection:'column', alignItems:'center'}}>
            <div style={{fontSize:'60px', animation:'gacha-shake 0.5s infinite'}}>💊</div>
            <h3 style={{color:'#FF6B6B', marginTop:'20px'}}>扭蛋轉動中...</h3>
            <p style={{color:'#888', fontSize:'12px'}}>正在過濾營業中的店家</p>
          </div>
        )}

        {stage === 'result' && winner && (
          <div style={{animation:'pop-in 0.5s ease'}}>
            <div style={{fontSize:'40px', marginBottom:'10px'}}>🎉</div>
            <h2 style={{margin:'0 0 10px', color:'#333'}}>決定就是這家！</h2>
            <div style={{border:'2px solid #FF6B6B', borderRadius:'16px', overflow:'hidden', margin:'15px 0', textAlign:'left'}}>
               {/* 修正：強制傳入 selected={true} 以觸發圖片自動載入 */}
               <PlaceCard place={winner} selected={true} isHot={false} isFavorite={false} onSelect={()=>{}} onToggleFav={()=>{}} />
            </div>
            <div style={{display:'flex', gap:'10px'}}>
              {/* 修正：按鈕改為回到選擇階段，而不是關閉 */}
              <button onClick={()=>setStage('select')} style={{flex:1, padding:'12px', background:'#f0f0f0', border:'none', borderRadius:'12px', cursor:'pointer', color:'#555'}}>再轉一次</button>
              <button onClick={()=>{ 
                  onClose(); 
                  const dest = `${winner.geometry.location.lat},${winner.geometry.location.lng}`;
                  window.open(`https://www.google.com/maps/dir/?api=1&destination=${dest}&travelmode=driving`);
                }} style={{flex:1, padding:'12px', background:'#FF6B6B', border:'none', borderRadius:'12px', cursor:'pointer', color:'white', fontWeight:'bold'}}>
                前往導航
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// --- Main App ---
function App() {
  const { isLoaded } = useJsApiLoader({ id: 'google-map-script', googleMapsApiKey: API_KEY, language: "zh-TW", libraries: LIBRARIES });
  
  const [map, setMap] = useState(null);
  const [userLocation, setUserLocation] = useState({ lat: 25.0478, lng: 121.5170 });
  const [restaurants, setRestaurants] = useState([]);
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [placeDetails, setPlaceDetails] = useState(null);
  const [activeCat, setActiveCat] = useState(0);
  const [manualSearch, setManualSearch] = useState("");
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState('list'); 
  const [currentUser, setCurrentUser] = useState(null);
  const [favorites, setFavorites] = useState([]); 
  
  const [radius, setRadius] = useState(1500);
  const [filterOpenNow, setFilterOpenNow] = useState(false);
  const [filterRating45, setFilterRating45] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [showReviews, setShowReviews] = useState(false);
  const [expandCategories, setExpandCategories] = useState(false);

  const [isGachaOpen, setIsGachaOpen] = useState(false);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        const docRef = doc(db, "users", user.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) { setFavorites(docSnap.data().favorites || []); } 
        else {
          const localFavs = JSON.parse(localStorage.getItem('favs') || '[]');
          if (localFavs.length > 0) { await setDoc(docRef, { favorites: localFavs }, { merge: true }); setFavorites(localFavs); }
        }
      } else { setFavorites(JSON.parse(localStorage.getItem('favs') || '[]')); }
    });
    return () => unsubscribe();
  }, []);

  const handleLogin = async () => { try { await signInWithPopup(auth, googleProvider); } catch (error) { console.error(error); } };
  const handleLogout = async () => { await signOut(auth); alert("已登出"); };

  const handleToggleFavorite = async (place) => {
    let newFavs;
    const exists = favorites.find(f => f.place_id === place.place_id);
    if (exists) newFavs = favorites.filter(f => f.place_id !== place.place_id);
    else newFavs = [...favorites, place];
    setFavorites(newFavs);
    if (currentUser) {
      const docRef = doc(db, "users", currentUser.uid);
      await setDoc(docRef, { favorites: newFavs }, { merge: true });
    } else {
      localStorage.setItem('favs', JSON.stringify(newFavs));
    }
  };

  const fetchDetails = async (placeId) => {
    setPlaceDetails(null);
    setShowReviews(false);
    try {
      const res = await axios.get(BACKEND_URL + '/api/place-details', { params: { place_id: placeId } });
      setPlaceDetails(res.data);
    } catch (err) { console.error(err); }
  };

  useEffect(() => { if (selectedPlace?.place_id) fetchDetails(selectedPlace.place_id); }, [selectedPlace]);

  const fetchRestaurants = async (location, config, currentRadius, isOpenNow) => {
    setLoading(true);
    try {
      const apiType = (config.keyword === 'hot' || config.keyword === 'new_store') ? 'restaurant' : config.type;
      const apiKw = (config.keyword === 'hot' || config.keyword === 'new_store') ? '' : config.keyword;

      const res = await axios.get(BACKEND_URL + '/api/restaurants', {
        params: { lat: location.lat, lng: location.lng, type: apiType, keyword: apiKw, radius: currentRadius, opennow: isOpenNow }
      });

      let results = res.data.results || [];
      if (window.google && window.google.maps && window.google.maps.geometry) {
        results = results.map(place => ({
          ...place,
          distance: window.google.maps.geometry.spherical.computeDistanceBetween(
            new window.google.maps.LatLng(location),
            new window.google.maps.LatLng(place.geometry.location)
          )
        }));
      }

      if (filterRating45) results = results.filter(r => r.rating >= 4.5);
      if (config.keyword === 'hot') results = results.sort((a, b) => (b.user_ratings_total * b.rating) - (a.user_ratings_total * a.rating)).slice(0, 10);
      if (config.keyword === 'new_store') {
        const knownKey = `known_${location.lat.toFixed(2)}_${location.lng.toFixed(2)}`;
        const known = JSON.parse(localStorage.getItem(knownKey) || '[]');
        if (known.length === 0) { localStorage.setItem(knownKey, JSON.stringify(results.map(r => r.place_id))); alert("已為此區域建立快照！"); } 
        else {
          const newOnes = results.filter(r => !known.includes(r.place_id));
          if (newOnes.length > 0) { results = newOnes; localStorage.setItem(knownKey, JSON.stringify([...known, ...newOnes.map(r => r.place_id)])); alert(`發現 ${newOnes.length} 間新餐廳！`); } 
          else { alert("此區域無新發現。"); }
        }
      }

      setRestaurants(results);
      if(isMobile && results.length) setMobileDrawerOpen(true);
    } catch (error) { console.error(error); }
    setLoading(false);
  };

  const triggerSearch = () => { fetchRestaurants(userLocation, CATEGORIES[activeCat], radius, filterOpenNow); };
  useEffect(() => { if (isLoaded && viewMode === 'list') triggerSearch(); }, [radius, filterOpenNow, filterRating45, activeCat, userLocation]);

  const handleLocationSearch = async (e) => {
    e.preventDefault();
    if (!manualSearch) return;
    try {
      const res = await axios.get(BACKEND_URL + '/api/geocode', { params: { address: manualSearch } });
      const { lat, lng, formatted_address } = res.data;
      const newLoc = { lat, lng };
      setUserLocation(newLoc);
      map?.panTo(newLoc);
      map?.setZoom(16);
      setActiveCat(1);
    } catch (error) { alert("找不到地點"); }
  };

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(pos => {
        const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserLocation(loc);
      });
    }
  }, []);

  // --- 扭蛋邏輯 ---
  const handleGachaRoll = (type) => {
    const pool = viewMode === 'favs' ? favorites : restaurants;
    if (!pool || pool.length === 0) {
      alert("目前列表沒有餐廳，請先搜尋或加入收藏！");
      return null;
    }

    let available = pool.filter(r => r.opening_hours && r.opening_hours.open_now);

    if (available.length === 0) {
      alert("哎呀！搜尋範圍內目前沒有營業中的店家，建議放寬搜尋條件。");
      return null;
    }

    let candidates = available;
    if (type === 'latenight') {
      const lateNightMatches = available.filter(r => r.name.includes("居酒屋") || r.name.includes("串燒") || r.types.includes("bar") || r.name.includes("宵夜"));
      if (lateNightMatches.length > 0) candidates = lateNightMatches;
    } else if (type === 'breakfast') {
      const breakfastMatches = available.filter(r => r.name.includes("早") || r.name.includes("豆漿") || r.types.includes("bakery"));
      if (breakfastMatches.length > 0) candidates = breakfastMatches;
    }

    const winner = candidates[Math.floor(Math.random() * candidates.length)];
    
    // 地圖連動：只有在真正「決定」要吃這家時（點了導航或關閉）才移動地圖，或是開獎時就移動。
    // 這裡選擇開獎時就移動，讓背景有變化。
    setSelectedPlace(winner);
    map?.panTo(winner.geometry.location);
    map?.setZoom(17);
    
    return winner;
  };

  const renderList = () => {
    const listData = viewMode === 'favs' ? favorites : restaurants;
    if (!listData.length) return <div style={{textAlign:'center', padding:'30px', color:'#999'}}>無資料</div>;
    return listData.map((place, index) => (
      <PlaceCard 
        key={place.place_id} place={place} index={index}
        selected={selectedPlace?.place_id === place.place_id}
        isHot={activeCat === 1 && viewMode === 'list'}
        isFavorite={favorites.find(f => f.place_id === place.place_id)}
        onSelect={() => { setSelectedPlace(place); map?.panTo(place.geometry.location); }}
        onToggleFav={handleToggleFavorite}
      />
    ));
  };

  const sidebarJSX = (
    <>
      <div style={{padding: '24px 24px 16px', background: 'white', borderBottom: '1px solid rgba(0,0,0,0.05)'}}>
        <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'20px'}}>
          <div>
            <h1 style={{margin:0, fontSize:'22px', fontWeight:'800', background:'linear-gradient(45deg, #FF6B6B, #FF8E53)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent'}}>Food Map</h1>
            <p style={{margin:'4px 0 0', fontSize:'12px', color:'#888'}}>探索周邊 {restaurants.length} 家美食</p>
          </div>
          {!currentUser ? (
             <button onClick={handleLogin} style={{border:'1px solid #eee', background:'white', padding:'8px 16px', borderRadius:'20px', fontSize:'13px', fontWeight:'600', cursor:'pointer', display:'flex', alignItems:'center', gap:'6px', boxShadow:'0 2px 8px rgba(0,0,0,0.05)', transition:'all 0.2s'}}><LogIn size={14}/> 登入</button>
          ) : (
             <div style={{display:'flex', alignItems:'center', gap:'8px', background:'#f8f9fa', padding:'4px 12px 4px 4px', borderRadius:'30px'}}>
               <img src={currentUser.photoURL} alt="user" style={{width:'28px', height:'28px', borderRadius:'50%', border:'2px solid white'}} />
               <button onClick={handleLogout} style={{border:'none', background:'none', fontSize:'12px', color:'#666', cursor:'pointer', fontWeight:'500'}}>登出</button>
             </div>
          )}
        </div>

        <form onSubmit={handleLocationSearch} style={{position:'relative', marginBottom:'16px'}}>
          <Search size={18} color="#999" style={{position:'absolute', left:'12px', top:'50%', transform:'translateY(-50%)'}}/>
          <input type="text" style={{...styles.searchInput, paddingLeft:'40px'}} placeholder="輸入地點 (例如: 台北車站)..." value={manualSearch} onChange={(e) => setManualSearch(e.target.value)}/>
        </form>

        <div style={{display:'flex', background:'#f0f2f5', padding:'4px', borderRadius:'12px'}}>
           {[ { id: 'list', label: '列表', icon: Sliders }, { id: 'favs', label: '收藏', icon: Heart } ].map(mode => (
             <button key={mode.id} onClick={()=>setViewMode(mode.id)} style={{
                 flex:1, padding:'8px', border:'none', borderRadius:'10px', 
                 background: viewMode===mode.id ? 'white' : 'transparent', 
                 color: viewMode===mode.id ? '#333' : '#888', fontWeight: viewMode===mode.id ? '600' : '500',
                 boxShadow: viewMode===mode.id ? '0 2px 8px rgba(0,0,0,0.08)' : 'none',
                 cursor:'pointer', display:'flex', justifyContent:'center', alignItems:'center', gap:'6px', transition:'all 0.2s'
               }}><mode.icon size={14} /> {mode.label}</button>
           ))}
           <button onClick={()=>setShowFilters(!showFilters)} style={{flex:1, border:'none', background:'transparent', color: showFilters?'#FF6B6B':'#888', cursor:'pointer', fontSize:'13px', fontWeight:'500'}}>{showFilters ? '收起篩選' : '更多篩選'}</button>
        </div>

        {showFilters && viewMode === 'list' && (
          <div style={{marginTop:'16px', paddingTop:'16px', borderTop:'1px dashed #eee', animation:'slideIn 0.3s ease'}}>
             <div style={{display:'flex', alignItems:'center', gap:'12px', marginBottom:'12px'}}>
                <span style={{fontSize:'12px', color:'#666', width:'60px'}}>範圍 {(radius/1000).toFixed(1)}km</span>
                <input type="range" min="500" max="5000" step="500" value={radius} onChange={(e) => setRadius(Number(e.target.value))} style={{flex:1, cursor:'pointer', accentColor:'#FF6B6B'}}/>
             </div>
             <div style={{display:'flex', gap:'10px'}}>
               <button onClick={()=>setFilterOpenNow(!filterOpenNow)} style={styles.toggleBtn(filterOpenNow)}><Clock size={14}/> 營業中</button>
               <button onClick={()=>setFilterRating45(!filterRating45)} style={styles.toggleBtn(filterRating45)}><Star size={14}/> 4.5★以上</button>
             </div>
          </div>
        )}
      </div>
      
      {viewMode === 'list' && (
        <div style={{padding: '16px 24px', background:'white'}}>
           <div style={{display:'flex', flexWrap:'wrap', gap:'8px'}}>
             {(expandCategories ? CATEGORIES : CATEGORIES.slice(0, 6)).map((cat, i) => (
                <button key={cat.label} onClick={()=>setActiveCat(i)} style={styles.categoryBtn(activeCat === i)}>{cat.label}</button>
             ))}
             <button onClick={() => setExpandCategories(!expandCategories)} style={styles.expandBtn}>
                {expandCategories ? <><ChevronUp size={14}/> 收起</> : <><ChevronDown size={14}/> 更多</>}
             </button>
           </div>
        </div>
      )}

      <div style={{flex: 1, overflowY: 'auto', padding: '16px 24px', background:'rgba(255,255,255,0.5)'}}>
        {loading ? (
          <div style={{textAlign:'center', marginTop:'60px', color:'#999', display:'flex', flexDirection:'column', alignItems:'center', gap:'10px'}}>
            <Sparkles className="spin" size={32} color="#FF6B6B"/>
            <span style={{fontSize:'14px'}}>尋找美味中...</span>
          </div>
        ) : renderList()}
      </div>
      
      <div style={{padding:'16px 24px 24px', background:'white', borderTop:'1px solid rgba(0,0,0,0.05)'}}>
         <button 
           onClick={()=>setIsGachaOpen(true)} 
           style={styles.diceBtn}
         >
            <Gift size={22}/> 今天吃什麼？ (幫我選)
         </button>
      </div>
    </>
  );

  if (!isLoaded) return <div>Loading...</div>;

  return (
    <div style={styles.container}>
      {!isMobile && <div style={styles.sidebarDesktop}>{sidebarJSX}</div>}
      {isMobile && (
        <>
          <div style={styles.mobileHeader}><form onSubmit={handleLocationSearch} style={{background:'white', height:'45px', borderRadius:'25px', boxShadow:'0 2px 10px rgba(0,0,0,0.1)', display:'flex', alignItems:'center', padding:'0 15px'}}><Search size={18} color="#666"/><input type="text" style={{border:'none', outline:'none', flex:1, marginLeft:'10px'}} placeholder="搜尋地點..." value={manualSearch} onChange={e=>setManualSearch(e.target.value)}/></form></div>
          <div style={styles.mobileDrawer(mobileDrawerOpen)}><div onClick={()=>setMobileDrawerOpen(!mobileDrawerOpen)} style={{height:'30px', display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer'}}><div style={{width:'40px', height:'4px', background:'#ddd', borderRadius:'2px'}}/></div><div style={{flex:1, overflow:'hidden', display:'flex', flexDirection:'column'}}>{sidebarJSX}</div></div>
        </>
      )}
      
      {/* 扭蛋機 Modal */}
      <GachaModal 
        isOpen={isGachaOpen} 
        onClose={()=>setIsGachaOpen(false)} 
        onRoll={handleGachaRoll}
      />

      <GoogleMap mapContainerStyle={{width:'100%', height:'100%'}} center={userLocation} zoom={15} onLoad={setMap} options={{disableDefaultUI:true}}>
        <Marker position={userLocation} icon={{path:window.google?.maps.SymbolPath.CIRCLE, scale:8, fillColor:"#4285F4", fillOpacity:1, strokeColor:"white", strokeWeight:2}}/>
        {(viewMode==='favs'?favorites:restaurants).map(p => <Marker key={p.place_id} position={p.geometry.location} onClick={()=>{setSelectedPlace(p); setMobileDrawerOpen(false);}}/>)}
        
        {selectedPlace && (
          <InfoWindow position={selectedPlace.geometry.location} onCloseClick={()=>setSelectedPlace(null)}>
            <div style={{padding:'5px', maxWidth:'280px', maxHeight:'400px', overflowY:'auto'}}>
              <h3 style={{margin:'0 0 5px 0'}}>{selectedPlace.name}</h3>
              
              <div style={{fontSize:'12px', color:'#555', marginBottom:'8px'}}>
                {placeDetails?.opening_hours ? (
                   <div style={{color: placeDetails.opening_hours.open_now ? '#2E7D32' : '#C62828', fontWeight:'bold'}}>
                      {placeDetails.opening_hours.weekday_text ? placeDetails.opening_hours.weekday_text[(new Date().getDay() + 6) % 7] : (placeDetails.opening_hours.open_now ? "營業中" : "休息中")}
                   </div>
                ) : (<div>載入中...</div>)}
              </div>

              <button onClick={()=>{window.open(`https://www.google.com/maps/dir/?api=1&destination=${selectedPlace.geometry.location.lat},${selectedPlace.geometry.location.lng}&travelmode=driving`);}} style={{width:'100%', background:'#4285F4', color:'white', border:'none', padding:'8px', borderRadius:'4px', cursor:'pointer', marginBottom:'10px'}}>導航前往</button>
              
              {placeDetails?.reviews && checkSuspiciousActivity(placeDetails.reviews) && (
                <div style={{background:'#FFF3E0', border:'1px solid #FFB74D', padding:'8px', borderRadius:'6px', fontSize:'12px', color:'#E65100', marginBottom:'10px', display:'flex', gap:'5px', alignItems:'start'}}>
                  <AlertTriangle size={16} style={{flexShrink:0}}/>
                  <div><strong>近期評論異常</strong><br/>最近有大量新增評論，請留意是否有灌水嫌疑。</div>
                </div>
              )}

              <div style={{borderTop:'1px solid #eee', paddingTop:'10px'}}>
                <div onClick={() => setShowReviews(!showReviews)} style={{display:'flex', alignItems:'center', justifyContent:'space-between', cursor:'pointer', fontSize:'13px', fontWeight:'bold', color:'#555'}}>
                   <div style={{display:'flex', alignItems:'center', gap:'5px'}}><MessageSquare size={14}/> 最新 5 則評論</div>
                   <div>{showReviews ? '▼' : '▶'}</div>
                </div>
                {showReviews && (
                  <div style={styles.reviewBox}>
                    {!placeDetails?.reviews ? <div style={{textAlign:'center', color:'#999', padding:'10px'}}>載入評論中...</div> : 
                     placeDetails.reviews.length === 0 ? <div style={{textAlign:'center', color:'#999'}}>暫無評論</div> : 
                     placeDetails.reviews.sort((a, b) => b.time - a.time).map((review, i) => (
                        <div key={i} style={styles.reviewItem}>
                          <div style={{display:'flex', justifyContent:'space-between', marginBottom:'2px'}}>
                            <strong style={{fontSize:'12px'}}>{review.author_name}</strong>
                            <span style={{color:'#888', fontSize:'11px'}}>{timeAgo(review.time)}</span>
                          </div>
                          <div style={{display:'flex', alignItems:'center', gap:'2px', marginBottom:'4px'}}>
                            {[...Array(5)].map((_, i) => <Star key={i} size={10} fill={i < review.rating ? "#FFC107" : "#eee"} color={i < review.rating ? "#FFC107" : "#ddd"}/>)}
                          </div>
                          <div style={{color:'#444', lineHeight:'1.4'}}>{review.text || "(無文字內容)"}</div>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>
    </div>
  );
}

export default App;