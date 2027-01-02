import { MediaResource } from "@/services/Resource/resource.type";
import { FlashList } from "@shopify/flash-list";
import { useRouter } from "expo-router";
import React from "react";
import { Text, View } from "react-native";
import SharedSectionHeader from "../shared/SharedSectionHeader";
import CategoryItemsList from "./CategoryItemsList";

type CategoryListProps = {
	groupedResources: { category: string; items: MediaResource[] }[];
	isLoading?: boolean;
};

const CategoryList = ({ groupedResources, isLoading }: CategoryListProps) => {
	const router = useRouter();

	const goToAll = (category: string) => {
		router.push({
			pathname: "/(app)/resources/[category]",
			params: { category: category },
		});
	};

	if (isLoading && groupedResources.length === 0) {
		return (
			<View>
				<CategoryItemsList items={[]} isLoading />
				<View className="h-6" />
				<CategoryItemsList items={[]} isLoading />
			</View>
		);
	}

	if (groupedResources.length === 0) {
		return (
			<View className="h-24 items-center justify-center px-12">
				<Text className="text-gray-400 text-sm text-center">
					No content available
				</Text>
			</View>
		);
	}

	return (
		<FlashList
			data={groupedResources}
			keyExtractor={(_, index) => index.toString()}
			ItemSeparatorComponent={() => <View className="h-6" />}
			contentContainerStyle={{
				paddingVertical: 8,
			}}
			estimatedItemSize={200} // tune this for better perf
			extraData={isLoading}
			renderItem={({ item: group }) => (
				<View>
					{/* Category Header */}
					<SharedSectionHeader
						title={group.category.toUpperCase()}
						onPress={() => goToAll(group.category)}
					/>

					{/* Category Items */}
					<CategoryItemsList
						items={group.items.slice(0, 10)}
						isLoading={isLoading}
					/>
				</View>
			)}
		/>
	);
};

export default CategoryList;
