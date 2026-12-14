import cottonBlightImg from '../assets/images/sample_cotton_blight_1797074959231.jpg';
import tomatoCurlImg from '../assets/images/sample_tomato_curl_1797074958256.jpg';
import wheatRustImg from '../assets/images/sample_wheat_rust_1797074960267.jpg';
import type { SampleScanCase } from '../types/krishi';

export const SAMPLE_SCAN_CASES: SampleScanCase[] = [
  {
    id: 'cotton-blight',
    title: 'Cotton Blight',
    crop: 'Cotton',
    subtitle: 'Angular dark brown lesions with yellow halos',
    imageUrl: cottonBlightImg,
    defaultSymptoms: ['Brown/Black Spots', 'Leaf Yellowing'],
  },
  {
    id: 'tomato-curl',
    title: 'Tomato Curl',
    crop: 'Tomato',
    subtitle: 'Upward curling margins & crinkled foliage',
    imageUrl: tomatoCurlImg,
    defaultSymptoms: ['Leaf Curling', 'Leaf Yellowing'],
  },
  {
    id: 'wheat-rust',
    title: 'Wheat Rust',
    crop: 'Wheat',
    subtitle: 'Orange-brown powdery streaks on leaf blades',
    imageUrl: wheatRustImg,
    defaultSymptoms: ['Brown/Black Spots'],
  },
];
