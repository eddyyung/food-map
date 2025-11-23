require('dotenv').config();
const express = require('express');
const axios = require('axios');
const cors = require('cors');
const app = express();

app.use(cors());
app.use(express.json());

const PORT = 5000;
const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY;

app.get('/api/status', (req, res) => {
  res.json({ status: GOOGLE_API_KEY ? 'active' : 'missing' });
});

// 1. 地點轉座標 (Geocoding)
app.get('/api/geocode', async (req, res) => {
  const { address } = req.query;
  if (!address) return res.status(400).json({ error: "請輸入地址" });

  try {
    let response = await axios.get('https://maps.googleapis.com/maps/api/geocode/json', {
      params: { address, key: GOOGLE_API_KEY, language: 'zh-TW', region: 'tw' }
    });

    if (response.data.status === 'ZERO_RESULTS') {
      response = await axios.get('https://maps.googleapis.com/maps/api/place/findplacefromtext/json', {
        params: { input: address, inputtype: 'textquery', fields: 'geometry,formatted_address', key: GOOGLE_API_KEY, language: 'zh-TW' }
      });
      if (response.data.candidates?.[0]) {
        const c = response.data.candidates[0];
        return res.json({ lat: c.geometry.location.lat, lng: c.geometry.location.lng, formatted_address: c.formatted_address || address });
      }
    }

    if (response.data.status !== 'OK') return res.status(400).json({ error: "找不到該地點" });
    const loc = response.data.results[0].geometry.location;
    res.json({ lat: loc.lat, lng: loc.lng, formatted_address: response.data.results[0].formatted_address });

  } catch (error) {
    res.status(500).json({ error: "Geocoding error" });
  }
});

// 2. 搜尋周邊餐廳 (支援動態半徑與篩選)
app.get('/api/restaurants', async (req, res) => {
  // 新增 opennow 參數
  const { lat, lng, radius = 1500, type = 'restaurant', keyword = '', opennow = 'false' } = req.query;
  
  try {
    const params = { 
      location: `${lat},${lng}`, 
      radius: radius, // 使用前端傳來的半徑
      language: 'zh-TW', 
      key: GOOGLE_API_KEY 
    };

    if (keyword !== 'new_store' && keyword !== 'hot' && keyword) params.keyword = keyword;
    if (type && type !== 'all') params.type = type;
    
    // 如果前端要求「營業中」，加入參數
    if (opennow === 'true') {
      params.opennow = true;
    }

    const response = await axios.get('https://maps.googleapis.com/maps/api/place/nearbysearch/json', { params });
    res.json({ results: response.data.results || [], status: response.data.status });
  } catch (error) {
    console.error("Places API Error:", error.message);
    res.status(500).json({ error: "Places API error" });
  }
});

// 3. 獲取餐廳詳細資料
app.get('/api/place-details', async (req, res) => {
  const { place_id } = req.query;
  if (!place_id) return res.status(400).json({ error: "Missing place_id" });

  try {
    const response = await axios.get('https://maps.googleapis.com/maps/api/place/details/json', {
      params: {
        place_id,
        // ⚠️ 修改處：加入 'reviews'
        fields: 'opening_hours,formatted_phone_number,website,photos,reviews,rating,user_ratings_total', 
        language: 'zh-TW',
        key: GOOGLE_API_KEY
      }
    });
    res.json(response.data.result || {});
  } catch (error) {
    console.error("Details Error:", error.message);
    res.status(500).json({ error: "Details API error" });
  }
});

// 4. ✨ 新增：圖片轉發 (Proxy)
// 讓後端幫忙抓圖片，解決前端 API Key 網址限制導致圖片破圖的問題
app.get('/api/photo', async (req, res) => {
  const { photo_reference } = req.query;
  if (!photo_reference) return res.status(400).send("Missing photo_reference");

  try {
    // 向 Google 請求圖片，並設定回傳類型為 'stream' (串流)
    const response = await axios.get('https://maps.googleapis.com/maps/api/place/photo', {
      params: {
        maxwidth: 400, // 設定圖片寬度
        photo_reference: photo_reference,
        key: GOOGLE_API_KEY // 使用權限全開的後端 Key
      },
      responseType: 'stream' 
    });

    // 將 Google 回傳的圖片資料流，直接轉管 (pipe) 給前端
    response.data.pipe(res);

  } catch (error) {
    console.error("Photo Proxy Error");
    res.status(500).send("Error fetching image");
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});