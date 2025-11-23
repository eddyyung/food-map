import React, { useState, useEffect } from 'react';
import { GoogleMap, useJsApiLoader, Marker, InfoWindow } from '@react-google-maps/api';
import axios from 'axios';
import { Dice5, Heart, Search, Sparkles, Image as ImageIcon, Clock, Sliders, LogIn, LogOut, Star, AlertTriangle, MessageSquare } from 'lucide-react';

// --- Firebase ---
import { signInWithPopup, signOut, onAuthStateChanged } from "firebase/auth";
import { doc, setDoc, getDoc } from "firebase/firestore";
import { auth, googleProvider, db } from './firebase';

const API_KEY = process.env.REACT_APP_GOOGLE_MAPS_API_KEY;
const LIBRARIES = ["geometry"];

// 如果是開發模式就用 localhost，上線後用環境變數設定的後端網址
const BACKEND_URL = process.env.NODE_ENV === 'production' 
  ? "https://您的後端專案名稱.onrender.com" // ⚠️ 這行等一下部署後端拿到網址再來填，暫時先留空
  : "http://localhost:5000";

// --- 樣式 ---
const styles = {
  container: { position: 'relative', width: '100%', height: '100vh', overflow: 'hidden', fontFamily: '"Microsoft JhengHei", sans-serif' },
  sidebarDesktop: {
    position: 'absolute', top: '20px', left: '20px', bottom: '20px', width: '400px',
    backgroundColor: 'white', borderRadius: '16px', boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
    zIndex: 10, display: 'flex', flexDirection: 'column', overflow: 'hidden'
  },
  mobileHeader: {
    position: 'absolute', top: '0', left: '0', right: '0', padding: '10px',
    background: 'linear-gradient(to bottom, rgba(255,255,255,1) 90%, rgba(255,255,255,0))',
    zIndex: 10, display: 'flex', flexDirection:'column', gap: '10px'
  },
  mobileDrawer: (isOpen) => ({
    position: 'absolute', left: 0, right: 0, bottom: 0,
    height: isOpen ? '75vh' : '50px', 
    backgroundColor: 'white', borderTopLeftRadius: '20px', borderTopRightRadius: '20px',
    boxShadow: '0 -2px 10px rgba(0,0,0,0.1)', zIndex: 20, transition: 'height 0.3s ease',
    display: 'flex', flexDirection: 'column'
  }),
  categoryBtn: (active) => ({
    padding: '6px 12px', borderRadius: '20px', border: active ? 'none' : '1px solid #eee',
    background: active ? '#FF6B6B' : 'white', color: active ? 'white' : '#555',
    fontSize: '13px', cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0, transition: '0.2s'
  }),
  card: (selected, isHot) => ({
    padding: '12px', margin: '0 0 10px 0', borderRadius: '12px',
    background: selected ? '#FFF0F0' : (isHot ? '#FFF8E1' : 'white'),
    border: selected ? '1px solid #FF6B6B' : '1px solid #f0f0f0',
    cursor: 'pointer', display: 'flex', gap: '12px', transition: '0.2s', alignItems: 'flex-start'
  }),
  filterSection: {
    padding: '10px 15px', background: '#fafafa', borderBottom: '1px solid #eee', fontSize: '13px', display: 'flex', flexDirection: 'column', gap: '10px'
  },
  toggleBtn: (active) => ({
    flex: 1, padding: '6px', borderRadius: '6px', border: '1px solid #ddd',
    background: active ? '#E8F5E9' : 'white', color: active ? '#2E7D32' : '#666',
    cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px'
  }),
  // 評論樣式
  reviewBox: {
    marginTop: '10px', borderTop: '1px solid #eee', paddingTop: '10px',
    maxHeight: '200px', overflowY: 'auto', fontSize: '12px'
  },
  reviewItem: {
    marginBottom: '10px', paddingBottom: '10px', borderBottom: '1px solid #f9f9f9'
  }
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
];

// Helper: 時間轉換 (e.g., 2天前)
const timeAgo = (timestamp) => {
  const seconds = Math.floor((new Date() - timestamp * 1000) / 1000);
  let interval = seconds / 31536000;
  if (interval > 1) return Math.floor(interval) + " 年前";
  interval = seconds / 2592000;
  if (interval > 1) return Math.floor(interval) + " 個月前";
  interval = seconds / 86400;
  if (interval > 1) return Math.floor(interval) + " 天前";
  interval = seconds / 3600;
  if (interval > 1) return Math.floor(interval) + " 小時前";
  return "剛剛";
};

// Helper: 灌水偵測邏輯
const checkSuspiciousActivity = (reviews) => {
  if (!reviews || reviews.length < 3) return false;
  // 檢查最近 14 天內的評論數量
  const now = new Date().getTime() / 1000;
  const recentReviews = reviews.filter(r => (now - r.time) < 14 * 24 * 60 * 60); // 14天
  // 如果 5 則裡面有 3 則以上是最近發的，且總評分人數不多(假設小店)，可能就是灌水
  // 這裡簡單判定：只要 5 則回傳中有 3 則是近期的，就發出警告
  return recentReviews.length >= 3;
};

const renderPrice = (level) => {
  if (level === undefined) return null;
  const symbols = ['免費', '$', '$$', '$$$', '$$$$'];
  return <span style={{color: '#333', fontWeight:'bold'}}>{symbols[level] || '$'}</span>;
};

const PlaceCard = ({ place, index, selected, isHot, onSelect, isFavorite, onToggleFav }) => {
  const [showPhoto, setShowPhoto] = useState(false);
  const photoUrl = place.photos?.[0]?.photo_reference 
    ? `https://maps.googleapis.com/maps/api/place/photo?maxwidth=400&photo_reference=${place.photos[0].photo_reference}&key=${API_KEY}` : null;

  return (
    <div style={styles.card(selected, isHot)} onClick={onSelect}>
      <div style={{width:'90px', flexShrink:0}}>
        {showPhoto && photoUrl ? (
          <img src={photoUrl} alt={place.name} style={{width:'100%', height:'90px', objectFit:'cover', borderRadius:'8px'}} />
        ) : (
          <div style={{width:'100%', height:'90px', background:'#eee', borderRadius:'8px', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', position:'relative'}}>
             <div style={{fontSize:'24px'}}>🍽️</div>
             {photoUrl && <button onClick={(e) => { e.stopPropagation(); setShowPhoto(true); }} style={{marginTop:'5px', fontSize:'10px', padding:'2px 6px', border:'1px solid #ccc', borderRadius:'4px', background:'white', cursor:'pointer', display:'flex', alignItems:'center', gap:'2px'}}><ImageIcon size={10}/> 看照片</button>}
             {isHot && index < 3 && <div style={{position:'absolute', top:'-5px', left:'-5px', background:'#FFC107', color:'black', width:'22px', height:'22px', borderRadius:'50%', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'12px', fontWeight:'bold', boxShadow:'0 2px 5px rgba(0,0,0,0.2)'}}>{index + 1}</div>}
          </div>
        )}
      </div>
      <div style={{flex:1}}>
        <div style={{display:'flex', justifyContent:'space-between', alignItems:'flex-start'}}>
          <strong style={{fontSize:'15px', lineHeight:'1.3'}}>{place.name}</strong>
          <Heart size={20} fill={isFavorite?'#FF6B6B':'none'} color={isFavorite?'#FF6B6B':'#ccc'} onClick={(e)=>{e.stopPropagation(); onToggleFav(place)}}/>
        </div>
        <div style={{fontSize:'13px', color:'#666', marginTop:'6px', display:'flex', alignItems:'center', flexWrap:'wrap', gap:'6px'}}>
           <span style={{color:'#FF9800', fontWeight:'bold'}}>{place.rating} ★</span>
           <span>({place.user_ratings_total})</span>
           {renderPrice(place.price_level) && <span>• {renderPrice(place.price_level)}</span>}
        </div>
        <div style={{fontSize:'13px', color:'#888', marginTop:'4px'}}>
           {place.distance ? `${Math.round(place.distance)} m` : ''} • {place.vicinity?.split(' ')[0]}
        </div>
        <div style={{fontSize:'12px', marginTop:'6px', color: place.opening_hours?.open_now ? '#2E7D32' : '#C62828', display:'flex', alignItems:'center', gap:'4px'}}>
           <Clock size={12}/> {place.opening_hours?.open_now ? '營業中' : '休息中'}
        </div>
      </div>
    </div>
  );
};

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
  
  // UI: 控制是否顯示詳細評論
  const [showReviews, setShowReviews] = useState(false);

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
        if (docSnap.exists()) {
          setFavorites(docSnap.data().favorites || []);
        } else {
          const localFavs = JSON.parse(localStorage.getItem('favs') || '[]');
          if (localFavs.length > 0) {
            await setDoc(docRef, { favorites: localFavs }, { merge: true });
            setFavorites(localFavs);
          }
        }
      } else {
        setFavorites(JSON.parse(localStorage.getItem('favs') || '[]'));
      }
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
    setShowReviews(false); // 重置評論顯示狀態
    try {
      const res = await axios.get(BACKEND_URL + '/api/place-details', { params: { place_id: placeId } });
      setPlaceDetails(res.data);
    } catch (err) { console.error(err); }
  };

  useEffect(() => {
    if (selectedPlace?.place_id) fetchDetails(selectedPlace.place_id);
  }, [selectedPlace]);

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
      if (config.keyword === 'new_store') { /* (省略重複的邏輯, 保持原樣即可) */ }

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

  // --- Render Helpers ---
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

  // Sidebar JSX (共用)
  const sidebarJSX = (
    <>
      <div style={{padding: '15px', background: 'white', borderBottom: '1px solid #f0f0f0'}}>
        <div style={{display:'flex', justifyContent:'space-between', marginBottom:'10px', alignItems:'center'}}>
          <div style={{fontWeight:'bold', fontSize:'18px'}}>🍴 美食地圖</div>
          {!currentUser ? (
             <button onClick={handleLogin} style={{border:'1px solid #ddd', background:'white', padding:'4px 10px', borderRadius:'15px', fontSize:'12px', cursor:'pointer', display:'flex', alignItems:'center', gap:'4px'}}>
               <LogIn size={12}/> 登入同步
             </button>
          ) : (
             <div style={{display:'flex', alignItems:'center', gap:'5px'}}>
               <img src={currentUser.photoURL} alt="user" style={{width:'24px', height:'24px', borderRadius:'50%'}} />
               <button onClick={handleLogout} style={{border:'none', background:'none', fontSize:'12px', color:'#888', cursor:'pointer'}}><LogOut size={14}/></button>
             </div>
          )}
        </div>
        <form onSubmit={handleLocationSearch} style={{display: 'flex', gap: '8px', background: '#f5f5f5', padding: '8px', borderRadius: '12px'}}>
          <Search size={20} color="#888"/>
          <input type="text" style={{border: 'none', background: 'transparent', outline: 'none', flex: 1, fontSize:'14px'}} placeholder="搜尋地點..." value={manualSearch} onChange={(e) => setManualSearch(e.target.value)}/>
        </form>
        <div style={{display:'flex', gap:'10px', marginTop:'10px'}}>
           <button onClick={()=>setShowFilters(!showFilters)} style={{flex:1, padding:'6px', background: showFilters?'#e3f2fd':'#fff', border:'1px solid #ddd', borderRadius:'6px', cursor:'pointer', display:'flex', justifyContent:'center', gap:'5px', fontSize:'13px', color:showFilters?'#1565C0':'#555'}}>
             <Sliders size={14}/> 進階篩選 {filterOpenNow||filterRating45 ? '•' : ''}
           </button>
           <button onClick={()=>setViewMode('favs')} style={{flex:1, padding:'6px', background: viewMode==='favs'?'#FFEBEE':'#fff', border:'1px solid #FFCDD2', color: viewMode==='favs'?'#C62828':'#555', borderRadius:'6px', cursor:'pointer', fontSize:'13px'}}>
             ❤️ 我的收藏
           </button>
           <button onClick={()=>setViewMode('list')} style={{flex:1, padding:'6px', background: viewMode==='list'?'#333':'#fff', color: viewMode==='list'?'#fff':'#555', border:'1px solid #333', borderRadius:'6px', cursor:'pointer', fontSize:'13px'}}>
             列表
           </button>
        </div>
      </div>
      {showFilters && viewMode === 'list' && (
        <div style={styles.filterSection}>
           <div style={{display:'flex', alignItems:'center', gap:'10px'}}>
              <span>範圍: {(radius/1000).toFixed(1)} km</span>
              <input type="range" min="500" max="5000" step="500" value={radius} onChange={(e) => setRadius(Number(e.target.value))} style={{flex:1, cursor:'pointer'}}/>
           </div>
           <div style={{display:'flex', gap:'10px'}}>
             <button onClick={()=>setFilterOpenNow(!filterOpenNow)} style={styles.toggleBtn(filterOpenNow)}><Clock size={14}/> 只看營業中</button>
             <button onClick={()=>setFilterRating45(!filterRating45)} style={styles.toggleBtn(filterRating45)}><Sparkles size={14}/> 4.5★以上</button>
           </div>
        </div>
      )}
      {viewMode === 'list' && (
        <div style={{padding: '10px 15px', display:'flex', gap:'8px', overflowX:'auto', background:'white', borderBottom:'1px solid #eee'}}>
          {CATEGORIES.map((cat, i) => <button key={cat.label} onClick={()=>setActiveCat(i)} style={styles.categoryBtn(activeCat === i)}>{cat.label}</button>)}
        </div>
      )}
      <div style={{flex: 1, overflowY: 'auto', padding: '15px', background:'#fafafa'}}>
        {loading ? <div style={{textAlign:'center', marginTop:'30px', color:'#666'}}><Sparkles className="spin" size={24}/> 搜尋中...</div> : renderList()}
      </div>
      <div style={{padding:'15px', background:'white', borderTop:'1px solid #eee'}}>
         <button onClick={()=>{
            const pool = viewMode==='favs'?favorites:restaurants;
            if(pool.length) { const r = pool[Math.floor(Math.random()*pool.length)]; setSelectedPlace(r); map?.panTo(r.geometry.location); map?.setZoom(17); }
         }} style={{width:'100%', padding:'12px', background:'#333', color:'white', border:'none', borderRadius:'12px', fontWeight:'bold', display:'flex', alignItems:'center', justifyContent:'center', gap:'8px', cursor:'pointer'}}>
            <Dice5 size={20}/> 幫我決定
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
      <GoogleMap mapContainerStyle={{width:'100%', height:'100%'}} center={userLocation} zoom={15} onLoad={setMap} options={{disableDefaultUI:true}}>
        <Marker position={userLocation} icon={{path:window.google?.maps.SymbolPath.CIRCLE, scale:8, fillColor:"#4285F4", fillOpacity:1, strokeColor:"white", strokeWeight:2}}/>
        {(viewMode==='favs'?favorites:restaurants).map(p => <Marker key={p.place_id} position={p.geometry.location} onClick={()=>{setSelectedPlace(p); setMobileDrawerOpen(false);}}/>)}
        
        {selectedPlace && (
          <InfoWindow position={selectedPlace.geometry.location} onCloseClick={()=>setSelectedPlace(null)}>
            <div style={{padding:'5px', maxWidth:'280px', maxHeight:'400px', overflowY:'auto'}}>
              <h3 style={{margin:'0 0 5px 0'}}>{selectedPlace.name}</h3>
              
              {/* 詳細時間 */}
              <div style={{fontSize:'12px', color:'#555', marginBottom:'8px'}}>
                {placeDetails?.opening_hours ? (
                   <div style={{color: placeDetails.opening_hours.open_now ? '#2E7D32' : '#C62828', fontWeight:'bold'}}>
                      {placeDetails.opening_hours.weekday_text ? placeDetails.opening_hours.weekday_text[(new Date().getDay() + 6) % 7] : (placeDetails.opening_hours.open_now ? "營業中" : "休息中")}
                   </div>
                ) : (<div>載入中...</div>)}
              </div>

              {/* 導航按鈕 */}
              <button onClick={()=>{window.open(`https://www.google.com/maps/dir/?api=1&destination=${selectedPlace.geometry.location.lat},${selectedPlace.geometry.location.lng}&travelmode=driving`);}} style={{width:'100%', background:'#4285F4', color:'white', border:'none', padding:'8px', borderRadius:'4px', cursor:'pointer', marginBottom:'10px'}}>導航前往</button>
              
              {/* ⚠️ 灌水偵測警告 */}
              {placeDetails?.reviews && checkSuspiciousActivity(placeDetails.reviews) && (
                <div style={{background:'#FFF3E0', border:'1px solid #FFB74D', padding:'8px', borderRadius:'6px', fontSize:'12px', color:'#E65100', marginBottom:'10px', display:'flex', gap:'5px', alignItems:'start'}}>
                  <AlertTriangle size={16} style={{flexShrink:0}}/>
                  <div>
                    <strong>近期評論異常</strong><br/>
                    最近有大量新增評論，請留意是否有灌水嫌疑。
                  </div>
                </div>
              )}

              {/* 評論區域 */}
              <div style={{borderTop:'1px solid #eee', paddingTop:'10px'}}>
                <div onClick={() => setShowReviews(!showReviews)} style={{display:'flex', alignItems:'center', justifyContent:'space-between', cursor:'pointer', fontSize:'13px', fontWeight:'bold', color:'#555'}}>
                   <div style={{display:'flex', alignItems:'center', gap:'5px'}}><MessageSquare size={14}/> 最新 5 則評論</div>
                   <div>{showReviews ? '▼' : '▶'}</div>
                </div>
                
                {showReviews && (
                  <div style={styles.reviewBox}>
                    {!placeDetails?.reviews ? (
                      <div style={{textAlign:'center', color:'#999', padding:'10px'}}>載入評論中...</div>
                    ) : placeDetails.reviews.length === 0 ? (
                      <div style={{textAlign:'center', color:'#999'}}>暫無評論</div>
                    ) : (
                      // 將評論依時間排序 (最新在上面)
                      placeDetails.reviews.sort((a, b) => b.time - a.time).map((review, i) => (
                        <div key={i} style={styles.reviewItem}>
                          <div style={{display:'flex', justifyContent:'space-between', marginBottom:'2px'}}>
                            <strong style={{fontSize:'12px'}}>{review.author_name}</strong>
                            <span style={{color:'#888', fontSize:'11px'}}>{timeAgo(review.time)}</span>
                          </div>
                          <div style={{display:'flex', alignItems:'center', gap:'2px', marginBottom:'4px'}}>
                            {[...Array(5)].map((_, i) => (
                              <Star key={i} size={10} fill={i < review.rating ? "#FFC107" : "#eee"} color={i < review.rating ? "#FFC107" : "#ddd"}/>
                            ))}
                          </div>
                          <div style={{color:'#444', lineHeight:'1.4'}}>{review.text || "(無文字內容)"}</div>
                        </div>
                      ))
                    )}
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