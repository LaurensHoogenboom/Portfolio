<script lang="ts">
	import { onMount } from 'svelte';
	import EditorJS, { type BlockToolConstructable } from '@editorjs/editorjs';
	import Header from '@editorjs/header';
	import Paragraph from '@editorjs/paragraph';
	import Button from '@ikbenbas/editorjs-button';
	import EditorjsColumns from '@calumk/editorjs-columns';
	import Accordion from 'editorjs-collapsible-block';
	import EditorjsList from '@editorjs/list';
	import type { IPortfolioItem } from '$lib/types/portfolio';
	import type { Upload } from '$lib/server/db/schema/uploads';
	import { CustomImage } from './customImageTool';
	import { SliderTool } from './customSliderTool';
	import Quote from '@editorjs/quote';

	let {
		portfolioItem,
		editor = $bindable(),
		unSavedUploadedImages = $bindable(),
		hasChanges = $bindable(false)
	}: { portfolioItem: IPortfolioItem; editor?: EditorJS; unSavedUploadedImages: Upload[]; hasChanges: boolean } = $props();

	const uploadImage = async (file: File) => {
		const formData = new FormData();
		formData.append('image', file);

		const response = await fetch('/uploadImage', {
			method: 'POST',
			body: formData
		});

		const json = await response.json();

		if (json.upload) {
			unSavedUploadedImages.push(json.upload as Upload);
		}

		return json;
	};

	const sanitize = {
		b: true,
		i: true,
		strong: true,
		a: true
	};

	const contentTools = {
		header: Header,
		paragraph: {
			class: Paragraph as BlockToolConstructable,
			config: {
				preserveBlank: true
			},
			sanitize: sanitize
		},
		button: {
			class: Button,
			config: {
				classes: ['button']
			}
		},
		accordion: {
			class: Accordion,
			sanitize: sanitize
		},
		image: {
			class: CustomImage as never,
			config: {
				uploader: {
					uploadByFile: uploadImage
				}
			}
		},
		slider: {
			class: SliderTool as never,
			config: {
				uploadByFile: uploadImage
			}
		},
		list: {
			class: EditorjsList,
			inlineToolbar: true,
			config: {
				defaultStyle: 'unordered'
			},
			sanitize: sanitize,
			maxLevel: 1
		},
		quote: Quote
	};

	const layoutTools = {
		columns: {
			class: EditorjsColumns,
			config: {
				EditorJsLibrary: EditorJS,
				tools: contentTools
			}
		}
	};

	onMount(() => {
		editor = new EditorJS({
			holder: 'editor',
			tools: { ...contentTools, ...layoutTools },
			defaultBlock: 'paragraph',
			data: portfolioItem.articleContent ?? undefined,
			onChange: async () => {
				hasChanges = true;
			},
			onReady: () => {
				setTimeout(() => {
					hasChanges = false;
				}, 500);
			}
		});
	});
</script>

<div id="editor"></div>

<style>
	#editor {
		width: 90%;
		margin: 0 auto;
		margin-top: var(--spacing-6);

		:global(.ce-paragraph, .cdx-list__item-content) {
			color: var(--grey-text);
			max-width: 850px;
		}

		:global(.accordion-wrapper) {
			color: var(--grey-text);
			background-color: var(--grey-inset-background);
			border-radius: 15px 15px 0 0;
		}

		:global(.ce-block:not([data-accordion-wrapper]) .ce-block__content) {
			width: 100%;
		}

		:global(.image-tool) {
			max-width: 850px;
			margin: 0 auto;
		}

		:global([data-accordion-wrapper]:not([data-readonly])) {
			margin-top: var(--spacing-4);
		}

		:global(img) {
			max-height: 80dvh;
			min-height: 200px;
			max-width: 100%;
			object-fit: cover;
			border-radius: var(--border-radius-2);
			filter: drop-shadow(var(--grey-shadow-1));
			margin: 0 auto;
			margin-bottom: var(--spacing-4);
		}

		:global(.slider-tool__grid) {
			display: grid;
			grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
			gap: var(--spacing-3);
		}

		:global(.slider-tool__slide) {
			position: relative;
			display: flex;
			flex-direction: column;
			gap: var(--spacing-2);
		}

		:global(.slider-tool__slide img) {
			width: 100%;
			height: 130px;
			min-height: 0;
			max-height: none;
			margin: 0;
		}

		:global(.slider-tool__caption) {
			min-height: 34px;
		}

		:global(.slider-tool__caption:empty::before) {
			content: attr(data-placeholder);
			opacity: 0.5;
		}

		:global(.slider-tool__actions) {
			position: absolute;
			top: 6px;
			right: 6px;
			display: flex;
			gap: 4px;
		}

		:global(.slider-tool__action) {
			border: none;
			border-radius: 4px;
			padding: 2px 8px;
			cursor: pointer;
			background: rgb(0 0 0 / 65%);
			color: #fff;
		}

		:global(.slider-tool__action:disabled) {
			opacity: 0.3;
			cursor: default;
		}

		:global(.slider-tool__number) {
			position: absolute;
			top: 6px;
			left: 6px;
			padding: 0 7px;
			border-radius: 10px;
			background: rgb(0 0 0 / 65%);
			color: #fff;
			font-size: 12px;
		}

		:global(.slider-tool__add) {
			display: flex;
			align-items: center;
			justify-content: center;
			min-height: 130px;
			border: 2px dashed var(--grey-borders);
			border-radius: var(--border-radius-2);
			cursor: pointer;
			color: var(--grey-text);
			text-align: center;
			padding: var(--spacing-2);
		}

		:global(.slider-tool__status) {
			margin: var(--spacing-2) 0 0;
			font-size: 0.85em;
		}

		:global(.cdx-quote) {
			margin: 0 auto;
			max-width: 850px;

			:global(.cdx-input) {
				font-family: 'Merriweather', serif;
			}
		}

		:global(input[type='checkbox']) {
			appearance: auto;
		}
	}
</style>
