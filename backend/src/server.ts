import { app } from './app.js';

app.listen(3000, '127.0.0.1', () => {
  console.log('Patient API listening at http://127.0.0.1:3000');
});
