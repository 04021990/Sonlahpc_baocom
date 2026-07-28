const express = require('express');
const path = require('path');
const app = express();

app.use(express.json());

// Phục vụ giao diện Frontend
app.use(express.static(path.join(__dirname, 'public')));

// ... Các routes API giữ nguyên ...