import React, { useEffect, useMemo, useState } from 'react';
import { Container, Carousel } from 'react-bootstrap';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import SearchBar from '../SearchBar/SearchBar.jsx';
import { FaPlane, FaHotel, FaSuitcaseRolling } from 'react-icons/fa';
import '../Hero/Hero.css';

const Hero = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [packages, setPackages] = useState([]);

  useEffect(() => {
    const fetchPackages = async () => {
      try {
        const res = await api.get('/packages');
        const data = Array.isArray(res.data) ? res.data : [];
        setPackages(data);
      } catch (error) {
        console.error('Error al cargar paquetes:', error);
      }
    };

    fetchPackages();
  }, []);

  const initialFilters = useMemo(
    () => ({
      query: searchParams.get('query') || '',
      origin: searchParams.get('origin') || '',
      destination: searchParams.get('destination') || '',
      departureDate: searchParams.get('date') || '',
      transportMode: searchParams.get('transportMode') || '',
      transportCategory: searchParams.get('transportCategory') || '',
      category: searchParams.get('category') || '',
      paymentMode: searchParams.get('paymentMode') || '',
      currency: searchParams.get('currency') || 'ARS',
      maxPrice: searchParams.get('maxPrice') || '',
      featuredOnly: searchParams.get('featuredOnly') === 'true'
    }),
    [searchParams]
  );

  const handleSearch = (filters) => {
    const params = new URLSearchParams();

    if (filters.query) params.set('query', filters.query);
    if (filters.origin) params.set('origin', filters.origin);
    if (filters.destination) params.set('destination', filters.destination);
    if (filters.departureDate) params.set('date', filters.departureDate);
    if (filters.transportMode) params.set('transportMode', filters.transportMode);
    if (filters.transportCategory) params.set('transportCategory', filters.transportCategory);
    if (filters.category) params.set('category', filters.category);
    if (filters.paymentMode) params.set('paymentMode', filters.paymentMode);
    if (filters.currency) params.set('currency', filters.currency);
    if (filters.maxPrice !== '') params.set('maxPrice', String(filters.maxPrice));
    if (filters.featuredOnly) params.set('featuredOnly', 'true');

    const queryString = params.toString();
    navigate(queryString ? `/packages?${queryString}` : '/packages');
  };

  return (
    <div className="heroWrapper">
      
      <Container>
        <SearchBar
          key={location.search}
          packages={packages}
          initialFilters={initialFilters}
          onSearch={handleSearch}
        />
      </Container>

      <Container fluid className="bannerContainer p-0">
        <Carousel fade controls={false} indicators={false} interval={1200} className="heroCarousel">
          <Carousel.Item>
            <div
              className="carouselSlide"
              style={{ backgroundImage: "url('/img/banner1.png')" }}
            >
              <div className="bannerOverlayGradient" />
              <div className="overlayContent">
                <Container>
                  <h1>
                    PAQUETES <span>TURÍSTICOS</span>
                  </h1>

                  <Container className="beneficios">
                    <div className="beneficioItem">
                      <FaPlane className="beneficioIcon" /> <span>Vuelos</span>
                    </div>
                    <div className="beneficioItem">
                      <FaHotel className="beneficioIcon" /> <span>Hoteles</span>
                    </div>
                    <div className="beneficioItem">
                      <FaSuitcaseRolling className="beneficioIcon" /> <span>Asistencia</span>
                    </div>
                  </Container>
                </Container>
              </div>
            </div>
          </Carousel.Item>

          <Carousel.Item>
            <div
              className="carouselSlide"
              style={{ backgroundImage: "url('/img/banner2.jpg')" }}
            >
              <div className="bannerOverlayGradient" />
              <div className="overlayContent">
                <Container>
                  <h1>
                    VERANO 2027<span>ANTICIPATE</span>
                  </h1>
                </Container>
              </div>
            </div>
          </Carousel.Item>
        </Carousel>
      </Container>
    </div>
  );
};

export default Hero;