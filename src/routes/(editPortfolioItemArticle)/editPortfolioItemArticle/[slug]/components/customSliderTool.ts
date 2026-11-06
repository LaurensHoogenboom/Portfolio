import type { API, BlockAPI, BlockTool, BlockToolConstructorOptions, ToolConfig } from '@editorjs/editorjs';

export interface ISliderSlideData {
	id: string;
	file: { url: string };
	caption: string;
}

export interface ISliderData {
	slides: ISliderSlideData[];
}

interface ISliderConfig extends ToolConfig {
	/** Same uploader signature as the Editor.js image tool: resolves to `{ success, file: { url } }`. */
	uploadByFile: (file: File) => Promise<{ success?: unknown; file?: { url?: string } }>;
}

const ICON =
	'<svg width="17" height="15" viewBox="0 0 17 15" xmlns="http://www.w3.org/2000/svg"><path d="M3 2h11a1 1 0 011 1v9a1 1 0 01-1 1H3a1 1 0 01-1-1V3a1 1 0 011-1zm1 2v7h9V4H4zM0 5h1v5H0V5zm16 0h1v5h-1V5z" fill="currentColor"/></svg>';

const createId = () =>
	typeof crypto !== 'undefined' && 'randomUUID' in crypto
		? `slide-${crypto.randomUUID()}`
		: `slide-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;

/**
 * Editor.js block tool for image sliders. Saves as:
 * { type: 'slider', data: { slides: [{ id, file: { url }, caption }] } }
 */
export class SliderTool implements BlockTool {
	private api: API;
	private block: BlockAPI;
	private readOnly: boolean;
	private config: ISliderConfig;
	private slides: ISliderSlideData[];
	private wrapper: HTMLElement | null = null;
	private grid: HTMLElement | null = null;
	private status: HTMLElement | null = null;

	static get toolbox() {
		return { title: 'Slider', icon: ICON };
	}

	static get isReadOnlySupported() {
		return true;
	}

	constructor({ data, config, api, readOnly, block }: BlockToolConstructorOptions<ISliderData, ISliderConfig>) {
		this.api = api;
		this.block = block;
		this.readOnly = readOnly;
		this.config = config as ISliderConfig;
		this.slides = Array.isArray(data?.slides) ? data.slides.map((s) => ({ ...s })) : [];
	}

	render(): HTMLElement {
		this.wrapper = document.createElement('div');
		this.wrapper.classList.add('slider-tool');

		this.grid = document.createElement('div');
		this.grid.classList.add('slider-tool__grid');
		this.wrapper.appendChild(this.grid);

		this.status = document.createElement('p');
		this.status.classList.add('slider-tool__status');
		this.wrapper.appendChild(this.status);

		this.renderGrid();
		return this.wrapper;
	}

	save(): ISliderData {
		return { slides: this.slides.map((s) => ({ id: s.id, file: { url: s.file.url }, caption: s.caption })) };
	}

	validate(data: ISliderData): boolean {
		return Array.isArray(data.slides) && data.slides.length > 0;
	}

	/** Called by Editor.js when the whole block is deleted. */
	removed() {
		this.slides.forEach((s) => this.deleteUpload(s.file.url));
	}

	private renderGrid() {
		if (!this.grid) return;
		this.grid.innerHTML = '';

		this.slides.forEach((slide, index) => this.grid!.appendChild(this.renderSlide(slide, index)));

		if (!this.readOnly) this.grid.appendChild(this.renderAddButton());
	}

	private renderSlide(slide: ISliderSlideData, index: number): HTMLElement {
		const item = document.createElement('div');
		item.classList.add('slider-tool__slide');

		const img = document.createElement('img');
		img.src = slide.file.url;
		img.alt = slide.caption;
		img.draggable = false;
		item.appendChild(img);

		const caption = document.createElement('div');
		caption.classList.add('cdx-input', 'slider-tool__caption');
		caption.contentEditable = this.readOnly ? 'false' : 'true';
		caption.dataset.placeholder = 'Caption';
		caption.innerHTML = slide.caption;
		caption.addEventListener('input', () => {
			slide.caption = caption.innerHTML;
			this.block.dispatchChange();
		});
		// Keep Enter from creating a new editor block while typing a caption.
		caption.addEventListener('keydown', (e) => {
			if (e.key === 'Enter') e.preventDefault();
		});
		item.appendChild(caption);

		if (!this.readOnly) {
			const actions = document.createElement('div');
			actions.classList.add('slider-tool__actions');
			actions.appendChild(this.actionButton('←', 'Move left', index === 0, () => this.move(index, -1)));
			actions.appendChild(
				this.actionButton('→', 'Move right', index === this.slides.length - 1, () => this.move(index, 1))
			);
			actions.appendChild(this.actionButton('✕', 'Remove slide', false, () => this.remove(index)));
			item.appendChild(actions);
		}

		const number = document.createElement('span');
		number.classList.add('slider-tool__number');
		number.textContent = String(index + 1);
		item.appendChild(number);

		return item;
	}

	private actionButton(label: string, title: string, disabled: boolean, onClick: () => void) {
		const button = document.createElement('button');
		button.type = 'button';
		button.classList.add('slider-tool__action');
		button.textContent = label;
		button.title = title;
		button.disabled = disabled;
		button.addEventListener('click', onClick);
		return button;
	}

	private renderAddButton(): HTMLElement {
		const label = document.createElement('label');
		label.classList.add('slider-tool__add');
		label.textContent = this.slides.length ? '+ Add images' : '+ Select images for the slider';

		const input = document.createElement('input');
		input.type = 'file';
		input.accept = 'image/*';
		input.multiple = true;
		input.hidden = true;
		input.addEventListener('change', async () => {
			const files = Array.from(input.files ?? []);
			input.value = '';
			await this.upload(files);
		});

		label.appendChild(input);
		return label;
	}

	private async upload(files: File[]) {
		if (!files.length) return;

		let failed = 0;

		for (let i = 0; i < files.length; i++) {
			this.setStatus(`Uploading ${i + 1} / ${files.length}…`);

			try {
				const response = await this.config.uploadByFile(files[i]);
				const url = response?.file?.url;

				if (!url) throw new Error('No url in upload response');

				this.slides.push({ id: createId(), file: { url }, caption: '' });
				this.renderGrid();
				this.block.dispatchChange();
			} catch (e) {
				console.log(e);
				failed++;
			}
		}

		this.setStatus(failed ? `${failed} image(s) could not be uploaded.` : '');
	}

	private move(index: number, direction: -1 | 1) {
		const target = index + direction;
		if (target < 0 || target >= this.slides.length) return;

		[this.slides[index], this.slides[target]] = [this.slides[target], this.slides[index]];
		this.renderGrid();
		this.block.dispatchChange();
	}

	private remove(index: number) {
		const [removed] = this.slides.splice(index, 1);
		if (removed) this.deleteUpload(removed.file.url);
		this.renderGrid();
		this.block.dispatchChange();
	}

	private setStatus(message: string) {
		if (this.status) this.status.textContent = message;
	}

	/** Mirrors CustomImage.removed(): the upload title is the filename without extension. */
	private deleteUpload(url: string) {
		try {
			const filename = url.split(/[\\/]/).pop();
			if (!filename) return;

			const title = filename.split('.')[0];
			fetch(`/deleteUpload/${title}`, { method: 'POST' });
		} catch (error) {
			console.log(error);
		}
	}
}
