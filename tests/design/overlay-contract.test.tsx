import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (_key: string, fallback: string) => fallback }),
}));
afterEach(cleanup);
function Confirmation({
  action = vi.fn(),
}: {
  action?: () => void | Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Ouvrir</button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Confirmer"
        description="Action sensible"
        confirmLabel="Valider"
        onConfirm={action}
      />
    </>
  );
}
describe('contrat des superpositions', () => {
  it('place le focus sur Annuler et rend le focus au déclencheur après Échap', async () => {
    render(<Confirmation />);
    const trigger = screen.getByText('Ouvrir');
    trigger.focus();
    fireEvent.click(trigger);
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByText('Annuler')),
    );
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  });
  it('ne déclenche jamais l’action lors de l’annulation', () => {
    const action = vi.fn();
    render(<Confirmation action={action} />);
    fireEvent.click(screen.getByText('Ouvrir'));
    fireEvent.click(screen.getByText('Annuler'));
    expect(action).not.toHaveBeenCalled();
  });
  it('reste ouvert et affiche une erreur si l’action échoue', async () => {
    render(
      <Confirmation
        action={() => Promise.reject(Error('offline'))}
      />,
    );
    fireEvent.click(screen.getByText('Ouvrir'));
    fireEvent.click(screen.getByText('Valider'));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByRole('alertdialog')).toBeTruthy();
  });
  it('offre un bouton de fermeture nommé dans chaque dialogue partagé', () => {
    render(
      <Dialog open>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>Éditeur</DialogTitle>
        </DialogContent>
      </Dialog>,
    );
    expect(screen.getByRole('button', { name: 'Fermer' })).toBeTruthy();
  });
});
