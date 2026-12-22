shader_type spatial;
render_mode unshaded, cull_disabled, depth_draw_opaque;

uniform sampler2D sprite_tex : source_color, filter_nearest;
uniform vec4 tint_color : source_color = vec4(1.0, 1.0, 1.0, 1.0);
uniform float flash_mix : hint_range(0.0, 1.0) = 0.0;
uniform vec4 flash_color : source_color = vec4(1.0, 0.92, 0.50, 1.0);

void fragment() {
	vec4 c = texture(sprite_tex, UV);
	if (c.a < 0.08) {
		discard;
	}
	vec3 rgb = mix(c.rgb, flash_color.rgb, flash_mix) * tint_color.rgb;
	ALBEDO = rgb;
	ALPHA = c.a * tint_color.a;
}
