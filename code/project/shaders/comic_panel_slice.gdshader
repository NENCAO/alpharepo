shader_type canvas_item;
render_mode unshaded;

uniform sampler2D panel_tex : filter_nearest;
uniform vec2 quad_tl = vec2(0.10, 0.10);
uniform vec2 quad_tr = vec2(0.92, 0.14);
uniform vec2 quad_br = vec2(0.88, 0.80);
uniform vec2 quad_bl = vec2(0.06, 0.74);
uniform float panel_alpha : hint_range(0.0, 1.0) = 0.0;
uniform int variant_mode = 0;
uniform float impact_flash : hint_range(0.0, 1.0) = 0.0;
uniform float chroma_strength : hint_range(0.0, 1.0) = 0.0;
uniform float radial_blur : hint_range(0.0, 1.0) = 0.0;
uniform float horiz_smear : hint_range(0.0, 1.0) = 0.0;
uniform vec2 focal_uv = vec2(0.5, 0.42);
uniform float sf6_ink_mix : hint_range(0.0, 1.0) = 0.0;
uniform float slice_progress : hint_range(0.0, 1.0) = 0.0;
uniform vec2 slice_p0 = vec2(0.0, 0.42);
uniform vec2 slice_p1 = vec2(1.0, 0.56);
uniform float slice_sep = 0.14;

float det2(vec2 a, vec2 b) {
	return a.x * b.y - a.y * b.x;
}

// Invert the same bilinear interpolation used to place the overlay's clash point.
vec2 panel_uv(vec2 p) {
	vec2 x = quad_tr - quad_tl;
	vec2 y = quad_bl - quad_tl;
	vec2 r = quad_tr - quad_br;
	vec2 b = quad_bl - quad_br;
	vec2 q = p - quad_tl;
	float area = det2(r, b);
	if (abs(area) < 0.0000001) {
		return vec2(-1.0);
	}
	// Four oriented edge tests reject the exterior before any texture fetches.
	if (det2(x, q) < 0.0 || det2(-r, p - quad_tr) < 0.0 ||
	    det2(b, p - quad_br) < 0.0 || det2(q, y) < 0.0) {
		return vec2(-1.0);
	}
	// q = x*u + (y + skew*u)*v. Eliminate v via a cross product.
	// Rationalizing the positive root also handles affine quads (a == 0).
	vec2 skew = quad_tl - quad_tr + quad_br - quad_bl;
	float a = det2(x, skew);
	float b_coeff = det2(x, y) - det2(q, skew);
	float c = det2(q, y);
	float discriminant = b_coeff * b_coeff + 4.0 * a * c;
	float denom = b_coeff + sqrt(max(0.0, discriminant));
	if (denom < 0.0000001) {
		return vec2(-1.0);
	}
	float u = 2.0 * c / denom;
	vec2 span = y + skew * u;
	float v = dot(q - u * x, span) / max(dot(span, span), 0.00000001);
	return vec2(u, v);
}

vec4 panel_sample(vec2 uv, vec2 margin) {
	return texture(panel_tex, clamp(uv, margin, vec2(1.0) - margin));
}

// Symmetric triangular kernel, with the center sample shared by both blur axes.
vec4 blur5(vec2 uv, vec2 stride_uv, vec2 margin, vec4 center) {
	vec4 near_pair = panel_sample(uv + stride_uv, margin) + panel_sample(uv - stride_uv, margin);
	vec4 far_pair = panel_sample(uv + 2.0 * stride_uv, margin) + panel_sample(uv - 2.0 * stride_uv, margin);
	return (3.0 * center + 2.0 * near_pair + far_pair) / 9.0;
}

void fragment() {
	if (panel_alpha <= 0.0) {
		discard;
	}
	vec2 p = UV;
	// This inverse translation must match _prepare_slice() in parry_vfx_renderer.gd.
	vec2 cut = slice_p1 - slice_p0;
	if (slice_progress > 0.001 && dot(cut, cut) > 0.00000001) {
		vec2 tangent = normalize(cut);
		vec2 normal = vec2(-tangent.y, tangent.x);
		float sd = dot(p - slice_p0, normal);
		float slide = slice_sep * slice_progress;
		float gap = slice_sep * slice_progress;
		if (abs(sd) < gap) {
			discard;
		}
		p -= sign(sd) * (tangent * slide + normal * gap);
	}
	vec2 uv = panel_uv(p);
	if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) {
		discard;
	}

	vec2 size_px = vec2(textureSize(panel_tex, 0));
	vec2 margin = 0.5 / size_px;
	vec2 delta = uv - focal_uv;
	vec4 center = panel_sample(uv, margin);
	vec4 c = center;
	if (radial_blur > 0.001) {
		c = mix(center, blur5(uv, delta * (0.042 * radial_blur), margin, center), 0.61);
	}
	if (horiz_smear > 0.001) {
		vec4 smeared = blur5(uv, vec2(0.032 * horiz_smear, 0.0), margin, center);
		c = mix(c, smeared, (0.50 + 0.40 * horiz_smear) * (1.0 - 0.35 * radial_blur));
	}
	if (chroma_strength > 0.001) {
		vec2 fringe = delta * (0.025 * chroma_strength);
		c.r = mix(c.r, panel_sample(uv - fringe, margin).r, 0.72 * chroma_strength);
		c.b = mix(c.b, panel_sample(uv + fringe, margin).b, 0.72 * chroma_strength);
	}
	if (variant_mode == 1 && sf6_ink_mix > 0.001) {
		float luma = dot(c.rgb, vec3(0.299, 0.587, 0.114));
		vec2 px = uv * size_px;
		vec2 grid = vec2(px.x + px.y, px.x - px.y) * 0.118;
		vec2 cell = fract(grid) - vec2(0.5);
		float radius = 0.48 * (1.0 - smoothstep(0.05, 0.86, luma));
		float dot_mask = 1.0 - smoothstep(radius, radius + 0.055, length(cell));
		vec3 ink = vec3(0.018, 0.012, 0.033);
		vec3 print_rgb = clamp((c.rgb - 0.26) * 1.32 + 0.08, ink, vec3(0.87));
		print_rgb = mix(ink, print_rgb, smoothstep(0.045, 0.32, luma));
		c.rgb = mix(c.rgb, mix(print_rgb, ink, 0.64 * dot_mask), sf6_ink_mix);
	}
	vec3 hot = variant_mode == 1 ? vec3(1.0, 0.78, 0.37) : vec3(1.0, 0.46, 0.94);
	float punch = impact_flash * (1.0 - smoothstep(0.0, 0.8, length(delta)));
	c.rgb = mix(c.rgb, mix(hot, vec3(1.0), punch), punch * 0.8);
	COLOR *= vec4(c.rgb, c.a * panel_alpha);
}
