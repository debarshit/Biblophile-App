import { useCallback, useEffect, useRef, useState } from 'react';
import instance from '../../../services/axios';
import requests from '../../../services/requests';
import { Book, ShelfUser, Visibility } from '../types';

interface UseTagShelfOptions {
    tagId: number;
    userData?: ShelfUser;
    accessToken: string;
    username?: string;
    isCollaborative: boolean;
    metaLoaded: boolean;
}

export function useTagShelf({
    tagId,
    userData,
    accessToken,
    isCollaborative,
    metaLoaded,
}: UseTagShelfOptions) {
    const [books, setBooks] = useState<Book[]>([]);
    const [loading, setLoading] = useState(false);
    const [page, setPage] = useState(0);
    const [hasMore, setHasMore] = useState(true);
    const [initialLoaded, setInitialLoaded] = useState(false);

    const [currentVisibility, setCurrentVisibility] =
        useState<Visibility>('everyone');

    const accessTokenRef = useRef(accessToken);
    accessTokenRef.current = accessToken;

    const requestIdRef = useRef(0);
    const effectiveUserId = isCollaborative ? undefined : userData?.userId;

    const fetchPage = useCallback(async (pageNum: number) => {
        const requestId = ++requestIdRef.current;
        const token = accessTokenRef.current;

        try {
            setLoading(true);

            const limit = 10;
            const offset = pageNum * limit;

           const response = isCollaborative
            ? await instance.get(
                requests.getCollaborativeBooks(
                    tagId.toString()
                ),
                {
                    headers: {
                        Authorization: token
                            ? `Bearer ${token}`
                            : '',
                    },
                    params: {
                        limit,
                        offset,
                    },
                }
            )
            : await instance.get(
                requests.fetchBooksByTag(tagId),
                {
                    headers: {
                        Authorization: token
                            ? `Bearer ${token}`
                            : '',
                    },
                    params: {
                        userId:
                            effectiveUserId,
                        limit,
                        offset,
                    },
                }
            );

            if (requestId !== requestIdRef.current) {
                return;
            }

            const newBooks: Book[] =
                response.data?.data?.books ?? [];

            setCurrentVisibility(
                response.data?.data?.tagVisibility ??
                    'everyone'
            );

            setBooks((prev) => {
                if (pageNum === 0) {
                    const seen = new Set<number>();
                    return newBooks.filter((b) => {
                        if (seen.has(b.bookId)) return false;
                        seen.add(b.bookId);
                        return true;
                    });
                }

                const ids = new Set(prev.map((b) => b.bookId));

                const filtered = newBooks.filter(
                    (b) => !ids.has(b.bookId)
                );

                return [...prev, ...filtered];
            });

            setHasMore(newBooks.length >= limit);
            if (pageNum === 0) {
                setInitialLoaded(true);
            }
        } catch (error) {
            if (requestId === requestIdRef.current) {
                console.error('Failed to fetch tag books:', error);
                if (pageNum === 0) {
                    setInitialLoaded(true);
                }
            }
        } finally {
            if (requestId === requestIdRef.current) {
                setLoading(false);
            }
        }
        },[
            tagId,
            effectiveUserId,
            isCollaborative,
        ]
    );

    const prevResetKeyRef = useRef<string | null>(null);
    const resetKey = `${tagId}:${effectiveUserId ?? ''}:${isCollaborative}`;

    useEffect(() => {
        if (prevResetKeyRef.current !== resetKey) {
            prevResetKeyRef.current = resetKey;
            requestIdRef.current += 1;
            setBooks([]);
            setHasMore(true);
            setInitialLoaded(false);
            if (page !== 0) {
                setPage(0);
                return;
            }
        }

        if (!metaLoaded) {
            return;
        }

        if (!isCollaborative && !effectiveUserId) {
            return;
        }

        fetchPage(page);
    }, [page, resetKey, metaLoaded, isCollaborative, effectiveUserId, fetchPage]);

    const loadMore = useCallback(() => {
        if (!initialLoaded) return;
        if (!loading && hasMore) {
            setPage((prev) => prev + 1);
        }
    }, [initialLoaded, loading, hasMore]);

    const updatePrivacy = useCallback(
        async (visibility: Visibility) => {
            try {
                await instance.put(
                    requests.updateShelfPrivacy,
                    {
                        tagId,
                        visibility,
                    },
                    {
                        headers: {
                            Authorization: `Bearer ${accessToken}`,
                        },
                    }
                );

                setCurrentVisibility(visibility);
            } catch (error) {
                console.error(
                    'Failed to update tag privacy',
                    error
                );
            }
        },
        [tagId, accessToken]
    );

    const refreshBooks = useCallback(() => {
        setBooks([]);
        setHasMore(true);

        if (page === 0) {
            fetchPage(0);
        } else {
            setPage(0);
        }
    }, [page, fetchPage]);

    const isInitialPending =
        metaLoaded &&
        (isCollaborative || Boolean(effectiveUserId)) &&
        !initialLoaded;

    return {
        books,
        loading: loading || isInitialPending,
        hasMore,
        currentVisibility,
        loadMore,
        updatePrivacy,
        refreshBooks,
    };
}