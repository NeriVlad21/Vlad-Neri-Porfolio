import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const publicDir = path.join(__dirname, 'public');

app.use(express.static(publicDir));

app.get('*', (req, res) => {
  const ext = path.extname(req.path).toLowerCase();
  if (ext && ext !== '.html') {
    return res.status(404).end();
  }
  return res.sendFile(path.join(publicDir, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Vlad Neri Portfolio listening on http://0.0.0.0:${PORT}`);
});
