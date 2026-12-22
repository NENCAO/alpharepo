shader_type canvas_item;
render_mode unshaded;

// Soft subtle blur + atmospheric dusk tint so Penacony pixel background stays readable without distracting from combat
uniform float blur_px : hint_range(0.0, 6.0) = 1.8;
uniform float darken : hint_range(0.0, 0.6) = 0.24;

void fragment() {
	vec2 px = TEXTURE_PIXEL_SIZE * blur_px;
	vec4 c = texture(TEXTURE, UV) * 0.28;
	c += texture(TEXTURE, UV + vec2(px.x, 0.0)) * 0.12;
	c += texture(TEXTURE, UV - vec2(px.x, 0.0)) * 0.12;
	c += texture(TEXTURE, UV + vec2(0.0, px.y)) * 0.12;
	c += texture(TEXTURE, UV - vec2(0.0, px.y)) * 0.12;
	c += texture(TEXTURE, UV + vec2(px.x, px.y)) * 0.06;
	c += texture(TEXTURE, UV + vec2(-px.x, px.y)) * 0.06;
	c += texture(TEXTURE, UV + vec2(px.x, -px.y)) * 0.06;
	c += texture(TEXTURE, UV + vec2(-px.x, -px.y)) * 0.06;
	c.rgb = mix(c.rgb, vec3(0.07, 0.05, 0.14), darken);
	COLOR = vec4(c.rgb, 1.0);
}
