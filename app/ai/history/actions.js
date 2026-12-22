'use server';
import { revalidatePath } from 'next/cache';
import { currentUser } from '@/auth';
import { deleteTurn, clearTurns } from '@/lib/aihist';

export async function deleteTurnAction(formData) {
  const user = await currentUser();
  if (!user) return;
  await deleteTurn(user.email, String(formData.get('id') || ''));
  revalidatePath('/ai/history');
}

export async function clearTurnsAction() {
  const user = await currentUser();
  if (!user) return;
  await clearTurns(user.email);
  revalidatePath('/ai/history');
}
