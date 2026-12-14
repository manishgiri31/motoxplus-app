import Feather from '@expo/vector-icons/Feather';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useCategories } from '@/api/hooks/useCategories';
import { useInfiniteProducts } from '@/api/hooks/useProducts';
import { useVehicleTaxonomy } from '@/api/hooks/useVehicles';
import type { Product } from '@/api/types';
import { useAuth } from '@/auth/useAuth';
import { Image } from '@/components/ui/Image';
import { useGridColumns } from '@/hooks/use-grid-columns';
import { useVehicleFilter } from '@/providers/VehicleFilterProvider';
import { CatalogProductCard } from '@/src/components/catalog/CatalogProductCard';
import { ProductTileSkeleton } from '@/src/components/catalog/CatalogSkeletons';
import { CategoryRail } from '@/src/components/catalog/CategoryRail';
import { SortSheet } from '@/src/components/catalog/SortSheet';
import { EmptyState, ErrorState } from '@/src/components/ui';
import { LargeTitleHeader, useLargeTitleScroll } from '@/src/components/ui/LargeTitleHeader';
import { SearchBar } from '@/src/components/ui/SearchBar';
import { ActiveFilterBar } from '@/src/components/vehicle/ActiveFilterBar';
import { PartSectionStrip } from '@/src/components/vehicle/PartSectionStrip';
import { VisualBrandStrip, VisualModelCarousel } from '@/src/components/vehicle/VisualVehicleStrip';
import { colors, font, radii, screenPaddingX, space, textStyles } from '@/src/theme';
import { HapticService } from '@/utils/haptics';
import { getSegmentImage } from '@/utils/segmentAssets';
import { PRODUCT_SORT_OPTIONS, sortProducts, type ProductSortOption } from '@/utils/sortProducts';
import {
  ALL_SEGMENT_PILLS,
  filterProductsBySegmentAndVehicle,
  filterTaxonomyBySegment,
  getSegmentDefinition,
  resolveBrandSlug,
} from '@/utils/vehicleSegments';

const GRID_GAP = 12;

export default function CatalogScreen() {
  const insets = useSafeAreaInsets();
  const { activeMode } = useAuth();
  const columns = useGridColumns();
  const { scrollY, onScroll } = useLargeTitleScroll();
  const {
    selectedSegment,
    selectedBrand,
    selectedVehicle,
    selectedSection,
    setSegment,
    setBrand,
    setVehicle,
    setSection,
    clearFilters,
  } = useVehicleFilter();

  const [search, setSearch] = useState('');
  const [selectedCategorySlug, setSelectedCategorySlug] = useState<string | null>(null);
  const [sort, setSort] = useState<ProductSortOption>('popular');
  const [sortSheetOpen, setSortSheetOpen] = useState(false);

  const categoriesQuery = useCategories();
  const taxonomyQuery = useVehicleTaxonomy();
  const taxonomyBrands = useMemo(() => taxonomyQuery.data?.brands ?? [], [taxonomyQuery.data]);

  const scopedBrands = useMemo(
    () => filterTaxonomyBySegment(taxonomyBrands, selectedSegment),
    [taxonomyBrands, selectedSegment]
  );

  const brandSlug = resolveBrandSlug(selectedBrand);
  const hasVehicleScope = selectedSegment !== 'ALL' || !!brandSlug || !!selectedVehicle?.slug;
  const productsQuery = useInfiniteProducts({
    segment: selectedSegment !== 'ALL' ? selectedSegment : undefined,
    brand: brandSlug,
    vehicle: selectedVehicle?.slug,
    variant: selectedVehicle?.variantSlug,
    section: hasVehicleScope ? selectedSection?.slug : undefined,
    category: selectedCategorySlug ?? undefined,
    search: search.trim().length >= 2 ? search.trim() : undefined,
    sort,
  });

  const fetchedProducts = useMemo(
    () => productsQuery.data?.pages.flatMap((p) => p.products) ?? [],
    [productsQuery.data]
  );

  const products = useMemo(() => {
    let list = filterProductsBySegmentAndVehicle(
      fetchedProducts,
      {
        segment: selectedSegment,
        brand: selectedBrand,
        vehicle: selectedVehicle,
        serverFiltered: hasVehicleScope,
      },
      taxonomyBrands
    );
    if (selectedCategorySlug) {
      list = list.filter((p) => p.category?.slug === selectedCategorySlug);
    }
    const q = search.trim().toUpperCase();
    if (q) {
      list = list.filter(
        (p) =>
          p.name.toUpperCase().includes(q) ||
          p.partNumber.toUpperCase().includes(q) ||
          p.brand.toUpperCase().includes(q)
      );
    }
    return sortProducts(list, sort, activeMode);
  }, [
    activeMode,
    fetchedProducts,
    hasVehicleScope,
    search,
    selectedBrand,
    selectedCategorySlug,
    selectedSegment,
    selectedVehicle,
    sort,
    taxonomyBrands,
  ]);

  const legacyVehicle = useMemo(
    () =>
      selectedBrand && selectedVehicle && selectedVehicle.slug
        ? {
            brandId: selectedBrand.id,
            brandName: selectedBrand.name,
            modelId: selectedVehicle.id,
            modelName: selectedVehicle.name,
            modelSlug: selectedVehicle.slug,
            variant: selectedVehicle.variantLabel ?? '',
            variantSlug: selectedVehicle.variantSlug ?? '',
          }
        : null,
    [selectedBrand, selectedVehicle]
  );

  const categories = categoriesQuery.data ?? [];
  const activeSegmentLabel = getSegmentDefinition(selectedSegment)?.label;
  const sortLabel = PRODUCT_SORT_OPTIONS.find((o) => o.value === sort)?.label ?? 'Popular';
  const totalCount = productsQuery.data?.pages[0]?.total ?? products.length;
  const cellWidth = `${100 / columns}%` as const;

  const listHeader = (
    <View style={styles.header}>
      <LargeTitleHeader title="Catalog" scrollY={scrollY} numberOfLines={1} />

      <View style={styles.searchWrap}>
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Filter by part name, number or brand…"
        />
      </View>

      {/* Segment Pills with bundled vehicle visuals */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillRow}>
        {ALL_SEGMENT_PILLS.map((pill) => {
          const active = selectedSegment === pill.id;
          return (
            <Pressable
              key={pill.id}
              onPress={() => {
                HapticService.light();
                setSegment(pill.id);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={({ pressed }) => [styles.segmentPill, active && styles.segmentPillActive, pressed && styles.pressed]}
            >
              {pill.id !== 'ALL' && (
                <View style={styles.segmentThumb}>
                  <Image
                    source={getSegmentImage(pill.id)}
                    style={styles.segmentThumbImg}
                    contentFit="contain"
                    cachePolicy="memory-disk"
                  />
                </View>
              )}
              <Text style={[styles.segmentPillText, active && styles.segmentPillTextActive]} maxFontSizeMultiplier={1.2}>
                {pill.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Visual Brand Cards */}
      {scopedBrands.length > 0 && (
        <VisualBrandStrip
          brands={scopedBrands}
          selectedBrand={selectedBrand}
          selectedSegment={selectedSegment}
          loading={taxonomyQuery.isLoading}
          onSelectBrand={setBrand}
        />
      )}

      {/* Visual Vehicle Model Photo Cards */}
      {(selectedBrand || selectedSegment !== 'ALL') && scopedBrands.length > 0 && (
        <VisualModelCarousel
          brands={scopedBrands}
          selectedBrand={selectedBrand}
          selectedVehicle={selectedVehicle}
          onSelectVehicle={(vehicle, brand) => setVehicle(vehicle, { brand })}
          onClearVehicle={() => setVehicle(null)}
        />
      )}

      {/* 14 Vehicle Part Sections (active once segment, brand, or vehicle is chosen) */}
      {hasVehicleScope && (
        <PartSectionStrip selectedSection={selectedSection} onSelectSection={setSection} />
      )}

      {/* Part Category horizontal chips */}
      {categories.length > 0 && (
        <View style={styles.chipGroup}>
          <Text style={styles.groupLabel} maxFontSizeMultiplier={1.2}>
            Part category
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillRow}>
            <Pressable
              onPress={() => {
                HapticService.light();
                setSelectedCategorySlug(null);
              }}
              style={({ pressed }) => [
                styles.chip,
                !selectedCategorySlug && styles.chipActive,
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.chipText, !selectedCategorySlug && styles.chipTextActive]} maxFontSizeMultiplier={1.2}>
                All Parts
              </Text>
            </Pressable>
            {categories.map((cat) => {
              const active = selectedCategorySlug === cat.slug;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => {
                    HapticService.light();
                    setSelectedCategorySlug(active ? null : cat.slug);
                  }}
                  style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.pressed]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]} maxFontSizeMultiplier={1.2}>
                    {cat.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Browse category tiles when viewing All segments with no search */}
      {selectedSegment === 'ALL' && !selectedCategorySlug && !search && categories.length > 0 && (
        <View style={styles.categoryRailWrap}>
          <CategoryRail categories={categories.slice(0, 12)} />
        </View>
      )}

      {/* Sort & Results Count Bar */}
      <View style={styles.countBar}>
        <Text style={styles.countText} maxFontSizeMultiplier={1.2}>
          {productsQuery.isLoading
            ? 'Loading parts…'
            : `${totalCount.toLocaleString('en-IN')} ${totalCount === 1 ? 'part' : 'parts'}${activeSegmentLabel ? ` · ${activeSegmentLabel}` : ''}`}
        </Text>
        <Pressable
          onPress={() => {
            HapticService.light();
            setSortSheetOpen(true);
          }}
          accessibilityRole="button"
          accessibilityLabel={`Sort parts, currently ${sortLabel}`}
          style={({ pressed }) => [styles.sortBtn, sort !== 'popular' && styles.sortBtnActive, pressed && styles.pressed]}
        >
          <Feather name="sliders" size={14} color={sort !== 'popular' ? colors.white : colors.ink} />
          <Text style={[styles.sortLabel, sort !== 'popular' && styles.sortLabelActive]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
            {`Sort: ${sortLabel}`}
          </Text>
        </Pressable>
      </View>
    </View>
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Sticky Active Vehicle / Segment quick-filter bar with thumbnail */}
      <ActiveFilterBar tone="surface" />

      {productsQuery.isError ? (
        <ErrorState error={productsQuery.error} onRetry={() => productsQuery.refetch()} />
      ) : (
        <Animated.FlatList
          key={`catalog-grid-${columns}`}
          data={productsQuery.isLoading ? [] : products}
          keyExtractor={(item: Product) => item.id}
          numColumns={columns}
          onScroll={onScroll}
          scrollEventThrottle={16}
          ListHeaderComponent={listHeader}
          contentContainerStyle={[
            styles.listContent,
            products.length === 0 && !productsQuery.isLoading && styles.emptyContent,
          ]}
          refreshControl={
            <RefreshControl
              refreshing={productsQuery.isRefetching && !productsQuery.isFetchingNextPage}
              onRefresh={() => {
                HapticService.light();
                productsQuery.refetch();
              }}
              tintColor={colors.ink3}
              colors={[colors.ink3]}
            />
          }
          renderItem={({ item }) => (
            <View style={[styles.cell, { width: cellWidth }]}>
              <CatalogProductCard
                product={item}
                vehicle={legacyVehicle}
                guaranteedFit={!!selectedVehicle}
              />
            </View>
          )}
          onEndReachedThreshold={0.5}
          onEndReached={() => {
            if (productsQuery.hasNextPage && !productsQuery.isFetchingNextPage) {
              productsQuery.fetchNextPage();
            }
          }}
          ListFooterComponent={
            productsQuery.isFetchingNextPage ? (
              <ActivityIndicator style={styles.loadingMore} color={colors.ink3} />
            ) : null
          }
          ListEmptyComponent={
            productsQuery.isLoading ? (
              <View style={styles.skeletonGrid}>
                {Array.from({ length: columns * 2 }).map((_, i) => (
                  <View key={i} style={[styles.cell, { width: cellWidth }]}>
                    <ProductTileSkeleton />
                  </View>
                ))}
              </View>
            ) : (
              <EmptyState
                icon="package"
                title={activeSegmentLabel ? `No ${activeSegmentLabel.toLowerCase()} parts found` : 'No parts found'}
                message="Try switching vehicle segment, brand, part category, or clearing filters."
                actionLabel="Reset all filters"
                onAction={() => {
                  setSearch('');
                  setSelectedCategorySlug(null);
                  setSort('popular');
                  clearFilters();
                }}
              />
            )
          }
        />
      )}

      <SortSheet
        visible={sortSheetOpen}
        value={sort}
        onChange={setSort}
        onClose={() => setSortSheetOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: {
    marginHorizontal: -(screenPaddingX - GRID_GAP / 2),
    paddingTop: space.sm,
    paddingBottom: space.sm,
    gap: space.md,
  },
  searchWrap: { paddingHorizontal: screenPaddingX },
  pillRow: { paddingHorizontal: screenPaddingX, gap: 8 },
  segmentPill: {
    height: 38,
    flexDirection: 'row',
    gap: 7,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    backgroundColor: colors.bgAlt,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentPillActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  segmentThumb: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.white,
    padding: 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  segmentThumbImg: { width: '100%', height: '100%' },
  segmentPillText: { ...font(600), fontSize: 13, lineHeight: 16, color: colors.ink },
  segmentPillTextActive: { color: colors.white },
  chipGroup: { gap: 6 },
  groupLabel: {
    ...font(600),
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: colors.ink3,
    paddingHorizontal: screenPaddingX,
  },
  chip: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { ...font(500), fontSize: 12, lineHeight: 16, color: colors.ink },
  chipTextActive: { color: colors.white },
  categoryRailWrap: { paddingTop: 2 },
  countBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: screenPaddingX,
    paddingTop: 2,
  },
  countText: { ...textStyles.callout, color: colors.ink2, fontVariant: ['tabular-nums'], flexShrink: 1 },
  sortBtn: {
    height: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    borderRadius: radii.pill,
    backgroundColor: colors.bgAlt,
    borderWidth: 1,
    borderColor: colors.line,
  },
  sortBtnActive: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  sortLabel: {
    ...font(600),
    fontSize: 12,
    lineHeight: 16,
    color: colors.ink,
  },
  sortLabelActive: {
    color: colors.white,
  },
  listContent: { paddingHorizontal: screenPaddingX - GRID_GAP / 2, paddingBottom: 24 },
  emptyContent: { flexGrow: 1 },
  cell: { paddingHorizontal: GRID_GAP / 2, paddingBottom: GRID_GAP },
  skeletonGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  loadingMore: { paddingVertical: space.lg },
  pressed: { opacity: 0.7 },
});
