import { CustomerForm } from '@/components/clientes/CustomerForm';

/**
 * Página de creación de cliente.
 * El formulario redirige al perfil del cliente recién creado.
 */
export default function NuevoClientePage() {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-xl font-bold text-content-primary">Nuevo cliente</h1>
      <CustomerForm />
    </div>
  );
}
