import Feather from '@expo/vector-icons/Feather';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useCategories } from '@/api/hooks/useCategories';
import { useInfiniteProducts } from '@/api/hooks/useProducts';
import { useVehicleTaxonomy } from '@/api/hooks/useVehicles';
import type { Product, SpecificVehicleSegment } from '@/api/types';
import { useAuth } from '@/auth/useAuth';
import { Image } from '@/components/ui/Image';
import { useGridColumns } from '@/hooks/use-grid-columns';
import { useVehicleFilter } from '@/providers/VehicleFilterProvider';
import { CatalogProductCard } from '@/src/components/catalog/CatalogProductCard';
import { ProductTileSkeleton } from '@/src/components/catalog/CatalogSkeletons';
import { SortSheet } from '@/src/components/catalog/SortSheet';
import { Button, EmptyState, ErrorState } from '@/src/components/ui';
import { SearchBar } from '@/src/components/ui/SearchBar';
import { ActiveFilterBar } from '@/src/components/vehicle/ActiveFilterBar';
import { PartSectionStrip } from '@/src/components/vehicle/PartSectionStrip';
import { VisualBrandStrip, VisualModelCarousel } from '@/src/components/vehicle/VisualVehicleStrip';
import { colors, font, radii, screenPaddingX, space, textStyles } from '@/src/theme';
import { HapticService } from '@/utils/haptics';
import { getSegmentImage } from '@/utils/segmentAssets';
import { PRODUCT_SORT_OPTIONS, sortProducts, type ProductSortOption } from '@/utils/sortProducts';
import {
  filterProductsBySegmentAndVehicle,
  filterTaxonomyBySegment,
  getSegmentDefinition,
  isSpecificVehicleSegment,
  parseVehicleSegment,
  resolveBrandSlug,
  SPECIFIC_SEGMENTS,
} from '@/utils/vehicleSegments';

const GRID_GAP = 12;

export default function SegmentDrilldownScreen() {
  const params = useLocalSearchParams<{ segment?: string }>();
  const parsedParam = parseVehicleSegment(params.segment);
  const paramSegment: SpecificVehicleSegment =
    parsedParam && isSpecificVehicleSegment(parsedParam) ? parsedParam : 'TWO_WHEELER';

  const { activeMode } = useAuth();
  const columns = useGridColumns();
  const {
    selectedSegment,
    selectedBrand,
    selectedVehicle,
    selectedSection,
    setSegment,
    setBrand,
    setVehicle,
    setSection,
  } = useVehicleFilter();

  // Keep VehicleFilterContext synced when navigating directly to /segment/[segment].
  useEffect(() => {
    if (selectedSegment !== paramSegment) {
      setSegment(paramSegment);
    }
  }, [paramSegment, selectedSegment, setSegment]);

  const activeSegment: SpecificVehicleSegment = isSpecificVehicleSegment(selectedSegment)
    ? selectedSegment
    : paramSegment;

  const segmentDef = getSegmentDefinition(activeSegment)!;
  const categoriesQuery = useCategories();
  const taxonomyQuery = useVehicleTaxonomy();
  const taxonomyBrands = useMemo(() => taxonomyQuery.data?.brands ?? [], [taxonomyQuery.data]);

  const segmentBrands = useMemo(
    () => filterTaxonomyBySegment(taxonomyBrands, activeSegment),
    [taxonomyBrands, activeSegment]
  );

  const activeBrandObj = useMemo(
    () =>
      selectedBrand
        ? segmentBrands.find((b) => b.id === selectedBrand.id || b.name === selectedBrand.name) ?? null
        : null,
    [segmentBrands, selectedBrand]
  );

  const activeModelObj = useMemo(
    () =>
      selectedVehicle && activeBrandObj
        ? activeBrandObj.models.find((m) => m.id === selectedVehicle.id || m.slug === selectedVehicle.slug) ?? null
        : null,
    [activeBrandObj, selectedVehicle]
  );

  const [search, setSearch] = useState('');
  const [selectedCategorySlug, setSelectedCategorySlug] = useState<string | null>(null);
  const [sort, setSort] = useState<ProductSortOption>('popular');
  const [sortSheetOpen, setSortSheetOpen] = useState(false);

  const brandSlug = resolveBrandSlug(selectedBrand);
  const productsQuery = useInfiniteProducts({
    segment: activeSegment,
    brand: brandSlug,
    vehicle: selectedVehicle?.slug,
    variant: selectedVehicle?.variantSlug,
    section: selectedSection?.slug,
    category: selectedCategorySlug ?? undefined,
    search: search.trim().length >= 2 ? search.trim() : undefined,
    sort,
  });

  const fetchedProducts = useMemo(
    () => productsQuery.data?.pages.flatMap((p) => p.products) ?? [],
    [productsQuery.data]
  );

  const filteredProducts = useMemo(() => {
    let list = filterProductsBySegmentAndVehicle(
      fetchedProducts,
      {
        segment: activeSegment,
        brand: selectedBrand,
        vehicle: selectedVehicle,
        serverFiltered: true,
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
    activeSegment,
    fetchedProducts,
    search,
    selectedBrand,
    selectedCategorySlug,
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

  const handleSegmentPress = (seg: SpecificVehicleSegment) => {
    if (seg === activeSegment) return;
    HapticService.light();
    setSegment(seg);
    router.setParams({ segment: seg });
  };

  const categories = categoriesQuery.data ?? [];
  const sortLabel = PRODUCT_SORT_OPTIONS.find((o) => o.value === sort)?.label ?? 'Popular';
  const totalCount = productsQuery.data?.pages[0]?.total ?? filteredProducts.length;
  const cellWidth = `${100 / columns}%` as const;

  const listHeader = (
    <View style={styles.headerContent}>
      <View style={styles.searchWrap}>
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder={`Search ${segmentDef.label.toLowerCase()} parts…`}
        />
      </View>

      {/* Top horizontal Segment Switcher with vehicle thumbnails */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillRow}>
        {SPECIFIC_SEGMENTS.map((seg) => {
          const active = seg.id === activeSegment;
          return (
            <Pressable
              key={seg.id}
              onPress={() => handleSegmentPress(seg.id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={({ pressed }) => [styles.segmentPill, active && styles.segmentPillActive, pressed && styles.pressed]}
            >
              <View style={styles.segmentThumb}>
                <Image
                  source={getSegmentImage(seg.id)}
                  style={styles.segmentThumbImg}
                  contentFit="contain"
                  cachePolicy="memory-disk"
                />
              </View>
              <Text style={[styles.segmentPillText, active && styles.segmentPillTextActive]} maxFontSizeMultiplier={1.2}>
                {seg.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Visual Brand Cards */}
      <VisualBrandStrip
        brands={segmentBrands}
        selectedBrand={selectedBrand}
        selectedSegment={activeSegment}
        loading={taxonomyQuery.isLoading}
        onSelectBrand={setBrand}
      />

      {/* Visual Vehicle Model Photo Cards */}
      <VisualModelCarousel
        brands={segmentBrands}
        selectedBrand={selectedBrand}
        selectedVehicle={selectedVehicle}
        onSelectVehicle={(vehicle, brand) => setVehicle(vehicle, { brand, segment: activeSegment })}
        onClearVehicle={() => setVehicle(null)}
      />

      {/* Variant selector when a vehicle has multiple variants */}
      {activeModelObj && activeModelObj.variants.length > 1 && (
        <View style={styles.filterGroup}>
          <Text style={styles.groupLabel} maxFontSizeMultiplier={1.2}>
            Variant
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillRow}>
            {activeModelObj.variants.map((variant) => {
              const active = selectedVehicle?.variantSlug === variant.slug;
              return (
                <Pressable
                  key={variant.id}
                  onPress={() => {
                    HapticService.light();
                    setVehicle({
                      id: activeModelObj.id,
                      name: activeModelObj.name,
                      slug: activeModelObj.slug,
                      heroImage: activeModelObj.heroImage,
                      variantSlug: variant.slug,
                      variantLabel: variant.name,
                    });
                  }}
                  style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.pressed]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]} maxFontSizeMultiplier={1.2}>
                    {variant.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* 14 Vehicle Part Sections */}
      <PartSectionStrip selectedSection={selectedSection} onSelectSection={setSection} />

      {/* Horizontal Part Category chips */}
      {categories.length > 0 && (
        <View style={styles.filterGroup}>
          <Text style={styles.groupLabel} maxFontSizeMultiplier={1.2}>
            Part category
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillRow}>
            <Pressable
              onPress={() => {
                HapticService.light();
                setSelectedCategorySlug(null);
              }}
              style={({ pressed }) => [styles.chip, !selectedCategorySlug && styles.chipActive, pressed && styles.pressed]}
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

      {/* Sort & Results Count Bar */}
      <View style={styles.resultsBar}>
        <Text style={styles.resultsCount} maxFontSizeMultiplier={1.2}>
          {productsQuery.isLoading
            ? `Loading ${segmentDef.label.toLowerCase()} parts…`
            : `${totalCount.toLocaleString('en-IN')} ${totalCount === 1 ? 'part' : 'parts'}`}
        </Text>
        <View style={styles.resultsActions}>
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
          <Button
            label="Catalog"
            variant="link"
            onPress={() => router.push('/(tabs)/categories')}
            style={styles.catalogBtn}
          />
        </View>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <Stack.Screen options={{ title: segmentDef.label }} />
      <ActiveFilterBar
        tone="surface"
        onChangePress={() => router.push('/(tabs)/categories')}
      />

      {productsQuery.isError ? (
        <ErrorState error={productsQuery.error} onRetry={() => productsQuery.refetch()} />
      ) : (
        <FlatList
          key={`seg-grid-${columns}`}
          data={productsQuery.isLoading ? [] : filteredProducts}
          keyExtractor={(item: Product) => item.id}
          numColumns={columns}
          ListHeaderComponent={listHeader}
          contentContainerStyle={[
            styles.gridContent,
            filteredProducts.length === 0 && !productsQuery.isLoading && styles.emptyGrow,
          ]}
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
          refreshControl={
            <RefreshControl
              refreshing={productsQuery.isRefetching && !productsQuery.isFetchingNextPage}
              onRefresh={() => productsQuery.refetch()}
              tintColor={colors.ink3}
              colors={[colors.ink3]}
            />
          }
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
                title={`No ${segmentDef.label.toLowerCase()} parts found`}
                message={
                  selectedVehicle
                    ? `No spare parts matched ${selectedBrand?.name ?? ''} ${selectedVehicle.name}. Try clearing the model or part category filter.`
                    : `No spare parts are listed for ${segmentDef.label} with the current filters.`
                }
                actionLabel={
                  selectedCategorySlug || selectedSection || selectedVehicle || selectedBrand || search
                    ? 'Reset filters'
                    : 'View all segments'
                }
                onAction={() => {
                  if (search) setSearch('');
                  else if (selectedCategorySlug) setSelectedCategorySlug(null);
                  else if (selectedSection) setSection(null);
                  else if (selectedVehicle) setVehicle(null);
                  else if (selectedBrand) setBrand(null);
                  else router.push('/(tabs)/categories');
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  headerContent: {
    marginHorizontal: -(screenPaddingX - GRID_GAP / 2),
    paddingTop: space.md,
    paddingBottom: space.sm,
    gap: space.md,
  },
  searchWrap: { paddingHorizontal: screenPaddingX },
  pillRow: {
    paddingHorizontal: screenPaddingX,
    gap: 8,
  },
  segmentPill: {
    height: 40,
    flexDirection: 'row',
    gap: 8,
    paddingLeft: 6,
    paddingRight: 12,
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
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.white,
    padding: 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  segmentThumbImg: { width: '100%', height: '100%' },
  segmentPillText: {
    ...font(600),
    fontSize: 13,
    lineHeight: 16,
    color: colors.ink,
  },
  segmentPillTextActive: {
    color: colors.white,
  },
  filterGroup: {
    gap: 6,
  },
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
    height: 34,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  chipText: {
    ...font(500),
    fontSize: 13,
    lineHeight: 16,
    color: colors.ink,
  },
  chipTextActive: {
    color: colors.white,
  },
  resultsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: screenPaddingX,
    paddingTop: space.xs,
  },
  resultsCount: {
    ...textStyles.callout,
    color: colors.ink2,
    fontVariant: ['tabular-nums'],
  },
  resultsActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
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
  catalogBtn: { paddingHorizontal: 0 },
  gridContent: {
    paddingHorizontal: screenPaddingX - GRID_GAP / 2,
    paddingBottom: space.x4,
  },
  emptyGrow: { flexGrow: 1 },
  cell: {
    paddingHorizontal: GRID_GAP / 2,
    paddingBottom: GRID_GAP,
  },
  skeletonGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  loadingMore: {
    paddingVertical: space.lg,
  },
  pressed: { opacity: 0.7 },
});
