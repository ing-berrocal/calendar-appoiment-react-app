import { Button, Loader, SelectPicker } from 'rsuite'
import { useTenant } from './TenantContext'

function SettingsPage() {
  const { tenants, selectedTenant, loading, error, selectTenant, reload } =
    useTenant()
  const options = tenants.map((item) => ({
    label: item.razonSocial,
    value: item.tenant,
  }))

  return (
    <section className="settings-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Administración</p>
          <h1>Configuración</h1>
          <p className="services-description">
            Selecciona la empresa con la que deseas trabajar.
          </p>
        </div>
      </div>

      <div className="settings-card">
        <label htmlFor="tenant-picker" className="settings-label">
          Empresa
        </label>

        {loading ? (
          <Loader content="Cargando empresas..." />
        ) : error ? (
          <div className="services-error" role="alert">
            <span>{error}</span>
            <Button size="sm" onClick={reload}>
              Reintentar
            </Button>
          </div>
        ) : tenants.length === 0 ? (
          <p role="status">No tienes empresas autorizadas.</p>
        ) : (
          <>
            <SelectPicker
              id="tenant-picker"
              data={options}
              value={selectedTenant}
              onChange={(value) => {
                if (value) selectTenant(value)
              }}
              cleanable={false}
              searchable={false}
              block
              placeholder="Selecciona una empresa"
            />
            <p className="settings-status" role="status">
              {selectedTenant
                ? `Empresa seleccionada: ${selectedTenant}`
                : 'Aún no has seleccionado una empresa.'}
            </p>
          </>
        )}
      </div>
    </section>
  )
}

export default SettingsPage
