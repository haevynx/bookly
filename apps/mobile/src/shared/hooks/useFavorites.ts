import { Alert } from '../components/AlertDialog';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { FavoriteBranchItem } from '@bookly/shared-types';
import { favoritesApi } from '../api/favoritesApi';
import { useAppStore } from '../store/useAppStore';
import { useAuthStore } from '../store/useAuthStore';

export const FAVORITES_QUERY_KEY = ['myFavorites'] as const;

export function useFavorites() {
  const authStatus = useAuthStore((s) => s.status);
  const language = useAppStore((s) => s.language);
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: FAVORITES_QUERY_KEY,
    queryFn: () => favoritesApi.listMyFavorites(),
    enabled: authStatus === 'authenticated',
    staleTime: 60_000,
  });

  const favoriteIds = new Set((query.data ?? []).map((f) => f.branchId));

  const toggleMutation = useMutation({
    mutationFn: async ({
      branchId,
      currentlyFavorited,
    }: {
      branchId: string;
      currentlyFavorited: boolean;
    }) => {
      if (currentlyFavorited) {
        await favoritesApi.removeFavorite(branchId);
      } else {
        await favoritesApi.addFavorite(branchId);
      }
      return { branchId, next: !currentlyFavorited };
    },
    onMutate: async ({ branchId, currentlyFavorited }) => {
      await queryClient.cancelQueries({ queryKey: FAVORITES_QUERY_KEY });
      const previous =
        queryClient.getQueryData<FavoriteBranchItem[]>(FAVORITES_QUERY_KEY) ??
        [];
      if (currentlyFavorited) {
        queryClient.setQueryData<FavoriteBranchItem[]>(
          FAVORITES_QUERY_KEY,
          previous.filter((f) => f.branchId !== branchId),
        );
      }
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(FAVORITES_QUERY_KEY, ctx.previous);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: FAVORITES_QUERY_KEY });
    },
  });

  const toggleFavorite = (branchId: string, onNeedLogin?: () => void) => {
    if (authStatus !== 'authenticated') {
      if (onNeedLogin) {
        onNeedLogin();
      } else {
        Alert.alert(
          language === 'vi' ? 'Đăng nhập để lưu tiệm' : 'Sign in to save shops',
          language === 'vi'
            ? 'Hãy đăng nhập tài khoản Bookly để lưu các tiệm yêu thích của bạn.'
            : 'Sign in to your Bookly account to save your favorite shops.',
        );
      }
      return;
    }

    const currentlyFavorited = favoriteIds.has(branchId);
    toggleMutation.mutate({ branchId, currentlyFavorited });
  };

  return {
    favorites: query.data ?? [],
    isLoading: query.isLoading,
    isFavorite: (branchId?: string) =>
      Boolean(branchId && favoriteIds.has(branchId)),
    toggleFavorite,
  };
}
