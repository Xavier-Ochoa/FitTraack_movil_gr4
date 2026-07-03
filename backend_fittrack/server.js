require('dotenv').config();

const app = require('./src/app');
const connectDB = require('./src/config/db');

const PORT = process.env.PORT || 4000;

async function start() {
  try {
    await connectDB();

    app.listen(PORT, () => {
      console.log(`[server] FitTrack Pro backend escuchando en http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('[server] Error al iniciar:', err.message);
    process.exit(1);
  }
}

start();
