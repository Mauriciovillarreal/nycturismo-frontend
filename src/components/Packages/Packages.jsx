import React, { useState, useEffect, useMemo } from 'react'
import { Container, Row, Col } from 'react-bootstrap'
import { useSearchParams } from 'react-router-dom'

import PackageCard from '../PackageCard/PackageCard.jsx'
import Loader from '../Loader/Loader.jsx'
import api from '../../services/api.js'
import { categoryBanners } from '../../data/categoryBanners.js'

import '../Packages/Packages.css'

function toDateKey(dateInput) {
  if (!dateInput) return ''
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
    return dateInput
  }
  const d = new Date(dateInput)
  if (Number.isNaN(d.getTime())) return ''
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, '0')
  const day = String(d.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function getDepartureAmount(priceItem, currency) {
  const amounts = priceItem?.amounts || {}
  if (currency === 'USD') {
    return typeof amounts.usd === 'number' ? amounts.usd : null
  }
  return typeof amounts.ars === 'number' ? amounts.ars : null
}

const Packages = () => {
  const [packages, setPackages] = useState([])
  const [loading, setLoading] = useState(true)

  const [searchParams] = useSearchParams()

  const query = (searchParams.get('query') || '').trim().toLowerCase()
  const origin = (searchParams.get('origin') || '').trim().toLowerCase()
  const destination = (searchParams.get('destination') || '').trim().toLowerCase()
  const date = searchParams.get('date') || ''
  const category = searchParams.get('category') || ''
  const transportMode = searchParams.get('transportMode') || ''
  const transportCategory = searchParams.get('transportCategory') || ''
  const paymentMode = searchParams.get('paymentMode') || ''
  const currency = searchParams.get('currency') === 'USD' ? 'USD' : 'ARS'
  const maxPriceParam = searchParams.get('maxPrice')
  const maxPrice = maxPriceParam !== null && maxPriceParam !== '' ? Number(maxPriceParam) : null
  const featuredOnly = searchParams.get('featuredOnly') === 'true'

  useEffect(() => {
    const fetchPackages = async () => {
      try {
        const res = await api.get('/packages')
        setPackages(Array.isArray(res.data) ? res.data : [])
      } catch (error) {
        console.error(error)
      } finally {
        setLoading(false)
      }
    }

    fetchPackages()
  }, [])

  const filteredPackages = useMemo(() => {
    return packages.filter(pkg => {
      if (origin && pkg?.origin?.trim().toLowerCase() !== origin) return false
      if (destination && pkg?.destination?.trim().toLowerCase() !== destination) return false

      if (category) {
        const targetCat = category.toLowerCase()
        const isMainCategory = pkg?.category?.toLowerCase() === targetCat
        const isSecondaryCategory = pkg?.secondaryCategories?.some(
          cat => cat?.toLowerCase() === targetCat
        )
        if (!isMainCategory && !isSecondaryCategory) return false
      }

      if (transportMode && pkg?.transport?.mode !== transportMode) return false
      if (transportCategory && pkg?.transport?.category !== transportCategory) return false
      if (paymentMode && pkg?.paymentMode !== paymentMode) return false
      if (featuredOnly && !pkg?.featured) return false

      if (query) {
        const inTitle = pkg?.title?.toLowerCase().includes(query)
        const inDesc = pkg?.description?.toLowerCase().includes(query)
        const inDest = pkg?.destination?.toLowerCase().includes(query)
        const inCircuit = (pkg?.circuits || []).some(
          c =>
            c?.title?.toLowerCase().includes(query) ||
            (c?.hotels || []).some(
              h =>
                h?.name?.toLowerCase().includes(query) ||
                h?.city?.toLowerCase().includes(query)
            )
        )
        if (!inTitle && !inDesc && !inDest && !inCircuit) return false
      }

      const departures = []
      ;(pkg?.circuits || []).forEach(circuit => {
        ;(circuit?.hotels || []).forEach(hotel => {
          ;(hotel?.departures || []).forEach(dep => {
            departures.push(dep)
          })
        })
      })

      if (date) {
        const matchingDeps = departures.filter(dep => toDateKey(dep?.date) === date)
        if (matchingDeps.length === 0) return false

        if (maxPrice !== null && !Number.isNaN(maxPrice)) {
          const hasAffordable = matchingDeps.some(dep =>
            (dep?.prices || []).some(priceItem => {
              const amount = getDepartureAmount(priceItem, currency)
              return typeof amount === 'number' && amount <= maxPrice
            })
          )
          if (!hasAffordable) return false
        }
      } else if (maxPrice !== null && !Number.isNaN(maxPrice)) {
        const hasAffordableAny = departures.some(dep =>
          (dep?.prices || []).some(priceItem => {
            const amount = getDepartureAmount(priceItem, currency)
            return typeof amount === 'number' && amount <= maxPrice
          })
        )
        if (!hasAffordableAny) return false
      }

      return true
    })
  }, [
    packages,
    query,
    origin,
    destination,
    date,
    category,
    transportMode,
    transportCategory,
    paymentMode,
    currency,
    maxPrice,
    featuredOnly
  ])

  const getPageTitle = () => {
    if (category) return category
    if (destination) return `Viajes a ${searchParams.get('destination')}`
    return 'Nuestros Paquetes Turísticos'
  }

  const activeBanner = category ? categoryBanners[category] : null

  if (loading) return <Loader />

  return (
    <>
      {activeBanner ? (
        <Container
          className="categoryBanner"
          style={{ backgroundImage: `url(${activeBanner.image})` }}
        >
          <div className="bannerOverlay">
            <Container className="h-100 d-flex flex-column justify-content-center align-items-center text-center text-white">
              <h1 className="bannerTitle">{getPageTitle()}</h1>
              {activeBanner.subtitle && (
                <p className="bannerSubtitle">{activeBanner.subtitle}</p>
              )}
            </Container>
          </div>
        </Container>
      ) : (
        <Container className="pt-5">
          <div className="mb-4 text-center text-md-start titlePackagesFiltered">
            <h1 className="text-center titlePackagesFiltered">
              {getPageTitle()}
            </h1>
          </div>
        </Container>
      )}

      <Container className="py-5">
        <Row>
          <Col xs={12}>
            {filteredPackages.length > 0 ? (
              <Row className="g-4 justify-content-center">
                {filteredPackages.map(pkg => {
                  const isDayTrip =
                    pkg.category?.toLowerCase() === 'miniturismo' ||
                    pkg.secondaryCategories?.some(cat => cat.toLowerCase() === 'miniturismo') ||
                    pkg.nights === 0 ||
                    pkg.nights === '0'

                  return (
                    <Col
                      key={pkg._id}
                      xxl={isDayTrip ? 4 : 3}
                      xl={isDayTrip ? 4 : 3}
                      lg={isDayTrip ? 6 : 4}
                      md={6}
                      sm={12}
                      xs={12}
                    >
                      <PackageCard pkg={pkg} />
                    </Col>
                  )
                })}
              </Row>
            ) : (
              <div className="text-center py-5">
                <h4>No se encontraron paquetes para la búsqueda seleccionada</h4>
              </div>
            )}
          </Col>
        </Row>
      </Container>
    </>
  )
}

export default Packages