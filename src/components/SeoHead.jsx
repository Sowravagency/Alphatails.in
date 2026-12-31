import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const SITE_URL = 'https://alphatails.in';

const ROUTE_SEO = {
  '/': {
    title: 'AlphaTails Tirupati | Pet Grooming, Vet Care & Shop — Andhra Pradesh',
    description:
      'Trusted pet grooming studio, vet clinic & online pet shop in Tirupati. Book dog & cat grooming, vaccination, diagnostics, boarding, home visits & order pet food across Tirupati, Chittoor, Nellore, Kadapa & Andhra Pradesh.',
  },
  '/appointment': {
    title: 'Book Pet Grooming, Vaccination & Boarding in Tirupati | AlphaTails',
    description:
      'Book live slots for dog & cat grooming, medicated baths, nail cutting, vaccination, deworming, diagnostics, boarding & home visits in Tirupati, serving Chittoor, Nellore, Kadapa & AP.',
  },
  '/consultation': {
    title: 'Veterinary Doctor Consultation in Tirupati | AlphaTails Pet Clinic',
    description:
      'Schedule an appointment with our experienced veterinarian in Tirupati for checkups, diagnostics, vaccinations & pet care advice. Serving Tirupati, Chittoor, Nellore, Kadapa & Andhra Pradesh.',
  },
  '/shop': {
    title: 'Online Pet Shop — Dog, Cat & Exotic Food | AlphaTails Andhra Pradesh',
    description:
      'Shop dry & wet dog food, cat food, exotic bird/fish/tortoise food, accessories, cosmetics, toys, bedding & carriers with fast delivery to Tirupati, Chittoor, Nellore, Kadapa & all of Andhra Pradesh.',
  },
  '/about': {
    title: 'About AlphaTails — Trusted Pet Care Studio & Clinic in Tirupati',
    description:
      'Learn about AlphaTails in Korlagunta, Tirupati — gentle grooming, sanitized studio, experienced vet care & quality pet essentials serving pet parents across Andhra Pradesh.',
  },
  '/contact': {
    title: 'Contact AlphaTails Tirupati | Address, Phone & Clinic Hours',
    description:
      'Visit AlphaTails at 18-2-268/12, Abbanna Colony Rd, opp. Sonovision, Korlagunta, Tirupati, AP 517501. Call +91 73960 54974. Open Mon–Sun, 9:30 AM – 7:30 PM.',
  },
  '/privacy': {
    title: 'Privacy Policy (DPDP Act) | AlphaTails',
    description:
      'Read AlphaTails privacy practices and customer data protection commitments under India\'s Digital Personal Data Protection (DPDP) Act.',
  },
};

export default function SeoHead() {
  const { pathname } = useLocation();

  useEffect(() => {
    const meta = ROUTE_SEO[pathname] || ROUTE_SEO['/'];
    document.title = meta.title;

    let descTag = document.querySelector('meta[name="description"]');
    if (!descTag) {
      descTag = document.createElement('meta');
      descTag.setAttribute('name', 'description');
      document.head.appendChild(descTag);
    }
    descTag.setAttribute('content', meta.description);

    let canonicalTag = document.querySelector('link[rel="canonical"]');
    if (!canonicalTag) {
      canonicalTag = document.createElement('link');
      canonicalTag.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalTag);
    }
    canonicalTag.setAttribute('href', `${SITE_URL}${pathname === '/' ? '/' : pathname}`);

    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', meta.title);
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute('content', meta.description);
    const ogUrl = document.querySelector('meta[property="og:url"]');
    if (ogUrl) ogUrl.setAttribute('content', `${SITE_URL}${pathname === '/' ? '/' : pathname}`);
  }, [pathname]);

  return null;
}
