import { useMemo, useState } from 'react'
import FilterBar from '../components/FilterBar.jsx'
import InstitutionSection from '../components/InstitutionSection.jsx'
import EmptyState from '../components/EmptyState.jsx'
import Modal from '../components/Modal.jsx'
import InstitutionDetails from '../components/InstitutionDetails.jsx'
import SearchBar from '../components/SearchBar.jsx'
import AnnouncementsBanner from '../components/announcements/AnnouncementsBanner.jsx'
import PublicPostsSection from '../components/posts/PublicPostsSection.jsx'
import { GradCapIcon, ToolsIcon } from '../components/icons.jsx'
import {
  INSTITUTIONS,
  INSTITUTION_TYPES,
  REGIONS,
  STATS,
  filterInstitutions,
} from '../data/institutions.js'
import styles from './InstitutionsPage.module.css'

export default function InstitutionsPage() {
  const [query, setQuery] = useState('')
  const [region, setRegion] = useState('all')
  const [type, setType] = useState('all')
  const [selectedInstitution, setSelectedInstitution] = useState(null)

  const filtered = useMemo(
    () => filterInstitutions(INSTITUTIONS, { query, region, type }),
    [query, region, type],
  )

  const universities = filtered.filter((inst) => inst.type === INSTITUTION_TYPES.university)
  const tvets = filtered.filter((inst) => inst.type === INSTITUTION_TYPES.tvet)
  const hasActiveFilters = query.trim() !== '' || region !== 'all' || type !== 'all'

  function resetFilters() {
    setQuery('')
    setRegion('all')
    setType('all')
  }

  return (
    <div className={styles.page} id="top">
      <div className="container">
        <section className={styles.hero}>
          <p className={styles.eyebrow}>Explore Higher Education &amp; Technical Training</p>
          <h1 className={styles.heroTitle}>Find the right institution for your future</h1>
          <p className={styles.heroSub}>
            Compare accredited Ethiopian universities and TVET colleges by location, programs, and
            admission requirements, all in one place.
          </p>
          <div className={styles.stats}>
            <span className={styles.stat}>
              <strong>{STATS.universities}</strong> Universities
            </span>
            <span className={styles.stat}>
              <strong>{STATS.tvets}</strong> TVET Colleges
            </span>
            <span className={styles.stat}>
              <strong>{STATS.regions}</strong> Regions &amp; Cities
            </span>
          </div>
        </section>

        <AnnouncementsBanner />

        <section id="search-controls" className={styles.controls} aria-label="Search and filters">
          <SearchBar
            value={query}
            onChange={setQuery}
            placeholder="Search by institution name, city, or program…"
          />
          <FilterBar
            type={type}
            onTypeChange={setType}
            region={region}
            regionOptions={REGIONS}
            onRegionChange={setRegion}
            resultCount={filtered.length}
            totalCount={INSTITUTIONS.length}
            hasActiveFilters={hasActiveFilters}
            onResetFilters={resetFilters}
          />
        </section>

        {filtered.length === 0 ? (
          <EmptyState onResetFilters={resetFilters} />
        ) : (
          <div className={styles.sections}>
            {(type === 'all' || type === 'university') && universities.length > 0 && (
              <InstitutionSection
                id="universities"
                title="Universities"
                tagline="Degree-granting higher education institutions"
                icon={GradCapIcon}
                accent="university"
                institutions={universities}
                onViewDetails={setSelectedInstitution}
              />
            )}
            {(type === 'all' || type === 'tvet') && tvets.length > 0 && (
              <InstitutionSection
                id="tvet"
                title="TVET Institutions"
                tagline="Technical & vocational training centers (Levels I–IV)"
                icon={ToolsIcon}
                accent="tvet"
                institutions={tvets}
                onViewDetails={setSelectedInstitution}
              />
            )}
          </div>
        )}

        <PublicPostsSection />
      </div>

      {selectedInstitution && (
        <Modal
          labelledById="institution-modal-title"
          onClose={() => setSelectedInstitution(null)}
        >
          <InstitutionDetails institution={selectedInstitution} />
        </Modal>
      )}
    </div>
  )
}
