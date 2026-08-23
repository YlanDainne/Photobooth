import express from 'express';
import { createServer } from 'http';
import cors from 'cors';

const app = express();
app.use(cors());

const server = createServer(app);

const PORT = process.env.PORT || 5000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Photobooth Server listening on port ${PORT}`);
});
